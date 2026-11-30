import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { parse } from '../../deploy/ds030/release-control.mjs';
import { command, loadProfile, SystemdAdapter, UNITS } from '../../deploy/ds030/lib/systemd.mjs';
import { cleanEnvironment, validateBuildPlan } from '../../scripts/ds030-verify-isolated.mjs';

test('repository CLI cannot access services, arbitrary options/profiles are rejected', () => {
  const result = spawnSync(process.execPath, ['deploy/ds030/release-control.mjs', 'begin', '--job', 'synthetic'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0); assert.match(result.stderr, /installed administrator tool required/);
  for (const args of [['begin', '--job', '../escape'], ['begin', '--job', 'a', '--unit', 'other'], ['status', '--job', 'a', '--job', 'b'], ['shell'], ['begin', '--job']]) assert.throws(() => parse(args));
  assert.throws(() => loadProfile('/tmp/not-an-installed-profile'), /profile path/);
});
test('bounded command succeeds, fails, and kills a timed-out process group', async () => {
  const now = () => performance.now();
  assert.equal((await command(process.execPath, ['-e', 'process.stdout.write("synthetic")'], now() + 2_000, now)), 'synthetic');
  await assert.rejects(() => command(process.execPath, ['-e', 'process.exit(7)'], now() + 2_000, now));
  const start = now(); await assert.rejects(() => command(process.execPath, ['-e', 'setInterval(()=>{},1000)'], now() + 60, now), /deadline/); assert.ok(now() - start < 2_000);
});
test('recovery fixes A and resets limits once, before app and proxy start', async t => {
  const parent = path.resolve('.local/ds030/tests'); fs.mkdirSync(parent, { recursive: true }); const dir = fs.mkdtempSync(path.join(parent, 'adapter-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const adapter = new SystemdAdapter({}, { from: 'a', to: 'b' }, dir, { now: () => 0 }); const calls = [];
  adapter.assertConfig = () => {}; adapter.assertWiring = async () => {}; adapter.check = async () => false; adapter.writeOverride = (u, r) => calls.push('configure:' + u + ':' + r);
  adapter.ctl = async (a, units) => { calls.push(a + ':' + units.join(',')); return ''; }; adapter.waitHealthy = async () => calls.push('healthy-app');
  const context = { deadline: 100, remaining: () => 100 }; await adapter.action('restore', 'a', context);
  assert.deepEqual(calls, ['configure:' + UNITS.app + ':a', 'configure:' + UNITS.proxy + ':a', 'daemon-reload:', 'reset-failed:' + Object.values(UNITS).join(','), 'start:' + UNITS.app, 'healthy-app', 'start:' + UNITS.proxy]);
  await assert.rejects(() => adapter.action('restore', 'a', context), /uncertain/);
  await assert.rejects(() => SystemdAdapter.prototype.ctl.call(new SystemdAdapter({}, {}, '', {}), 'reload', ['other'], 10), /forbidden/);
});
test('cancel selects only owned unit jobs and settles stops before restore', async () => {
  const a = new SystemdAdapter({}, { from: 'a' }, '', {}), calls = [];
  a.check = async () => false; a.properties = async () => ({ Job: '0' });
  a.ctl = async (verb, args) => { calls.push([verb, args]); return verb === 'list-jobs' ? '12 notify-me.service start running\n13 unrelated.service start running' : ''; };
  await a.cancel({ deadline: 100 }); assert.ok(calls.some(([v, xs]) => v === 'cancel' && xs[0] === '12'));
  assert.equal(calls.some(([v, xs]) => v === 'cancel' && xs[0] === '13'), false);
  assert.deepEqual(calls.slice(-2), [['stop', [UNITS.proxy]], ['stop', [UNITS.app]]]);
});
test('operating environment cannot be inherited by build; input estimate and IDs required', () => {
  const env = cleanEnvironment({ PATH: '/untrusted', NODE_OPTIONS: '--unsafe' }); assert.equal('NODE_OPTIONS' in env, false);
  for (const key of ['NOTIFY_DATABASE_PATH', 'DATABASE_URL', 'GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_PROJECT_ID']) assert.throws(() => cleanEnvironment({ [key]: 'synthetic' }), /forbidden/);
  assert.throws(() => validateBuildPlan({ job: '../x' })); assert.throws(() => validateBuildPlan({ job: 'x', source: process.cwd(), workingBytes: 0 }));
  const p = validateBuildPlan({ job: 'synthetic', source: process.cwd(), input: { revision: 'test' }, workingBytes: 2 ** 30 }); assert.equal(p.output, path.join(process.cwd(), '.local/ds030/synthetic/source'));
});
test('ineffective or untracked drop-ins cannot trigger a restart', async () => {
  const a = new SystemdAdapter({ root: '/opt/notify-me-release', caddy: '/opt/notify-me-release/tools/id/caddy' }, { configHashes: {} }, '', {});
  a.properties = async () => ({ ExecStart: '{ path=/bin/false ; argv[]=/bin/false ; }', WorkingDirectory: '/elsewhere' });
  await assert.rejects(() => a.assertWiring(UNITS.app, 'a', false, 100), /not effective/);
  a.properties = async () => ({ ExecStart: '{ path=/opt/notify-me-release/releases/a/runtime/bin/node ; argv[]=/opt/notify-me-release/releases/a/runtime/bin/node /opt/notify-me-release/releases/a/dist/server/main.js ; }', WorkingDirectory: '/opt/notify-me-release/releases/a', DropInPaths: '/foreign.conf' });
  await assert.rejects(() => a.assertWiring(UNITS.app, 'a', false, 100), /untracked/);
});
test('physical target flock excludes concurrent work and releases after worker death', async t => {
  const parent = path.resolve('.local/ds030/tests'); fs.mkdirSync(parent, { recursive: true }); const dir = fs.mkdtempSync(path.join(parent, 'lock-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lock = path.join(dir, 'target.lock'), marker = path.join(dir, 'ready'), now = () => performance.now();
  const code = 'require("node:fs").writeFileSync(process.argv[1], "ready"); setInterval(()=>{},1000)';
  const owner = command('/usr/bin/flock', ['-n', lock, process.execPath, '-e', code, marker], now() + 1_500, now).catch(e => e);
  for (let n = 0; n < 100 && !fs.existsSync(marker); n++) await sleep(10);
  assert.equal(fs.existsSync(marker), true);
  await assert.rejects(() => command('/usr/bin/flock', ['-n', lock, process.execPath, '-e', 'process.exit(0)'], now() + 500, now));
  assert.match((await owner).message, /deadline/);
  await command('/usr/bin/flock', ['-n', lock, process.execPath, '-e', 'process.exit(0)'], now() + 1_000, now);
});
test('persistent selection wiring cannot reset environment or retain a candidate path', t => {
  const parent = path.resolve('.local/ds030/tests'); fs.mkdirSync(parent, { recursive: true }); const home = fs.mkdtempSync(path.join(parent, 'config-')); t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const a = new SystemdAdapter({ home, root: '/opt/notify-me-release', caddy: '/opt/notify-me-release/tools/verified-tools/caddy' }, {}, '', {});
  for (const [unit, template] of [[UNITS.app, 'app'], [UNITS.proxy, 'proxy']]) { const file = home + '/.config/systemd/user/' + unit + '.d/80-ds030-release.conf'; fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, fs.readFileSync('deploy/ds030/templates/' + template + '-persistent.conf.in', 'utf8').replace('@TOOL_ID@', 'verified-tools')); }
  a.assertPersistent(); const file = home + '/.config/systemd/user/' + UNITS.app + '.d/80-ds030-release.conf'; fs.appendFileSync(file, 'Environment=NOTIFY_DATABASE_PATH=/wrong\n');
  assert.throws(() => a.assertPersistent(), /wiring mismatch/);
});
