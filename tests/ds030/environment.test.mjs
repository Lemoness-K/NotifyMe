import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import { prepareBuildEnvironment, prepareBrowserLibraries, prepareBrowserFonts, buildScopeArgs, cleanupBuildScope, validateBuildPlan } from '../../scripts/ds030-verify-isolated.mjs';
import { digest } from '../../deploy/ds030/lib/files.mjs';
import { rehearsalTarget, RehearsalAdapter } from '../../deploy/ds030/lib/rehearsal.mjs';
import { UNITS, SystemdAdapter, command } from '../../deploy/ds030/lib/systemd.mjs';

test('only the exact unloaded-unit reset diagnostic is benign; permission and other-unit errors fail', async () => {
  const message = 'Failed to reset failed state of unit synthetic.service: Unit synthetic.service not loaded.';
  const policy = { exitCode: 1, stderr: message }, now = () => performance.now();
  const args = text => ['-e', 'process.stderr.write(' + JSON.stringify(text) + ');process.exit(1)'];
  await command(process.execPath, args(message + '\n'), now() + 1000, now, policy);
  await assert.rejects(() => command(process.execPath, args('Access denied'), now() + 1000, now, policy), /command failed/);
  await assert.rejects(() => command(process.execPath, args(message.replaceAll('synthetic.service', 'other.service')), now() + 1000, now, policy), /command failed/);
});

test('cleanup stops only the named test scope, including descendants after a failed test', async () => {
  const calls = []; let stopped = false;
  const invoke = args => { calls.push(args); if (args.includes('stop')) stopped = true; return { status: 0, stdout: stopped ? 'LoadState=not-found\nActiveState=inactive\n' : 'LoadState=loaded\nActiveState=active\n' }; };
  await cleanupBuildScope('ds030-verify-synthetic.scope', invoke);
  assert.equal(stopped, true); assert.equal(calls.filter(x => x.includes('stop')).length, 1);
  const before = calls.length; await assert.rejects(() => cleanupBuildScope('notify-me.service', invoke), /forbidden/); assert.equal(calls.length, before);
  assert.ok(buildScopeArgs('/synthetic', '/plan', '/worker').some(x => /^--unit=ds030-verify-.*\.scope$/.test(x)));
});

test('browser font configuration uses only pinned local fonts and a private cache', t => {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'fonts-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = dir + '/font-input'; fs.writeFileSync(source, 'synthetic-font');
  const env = prepareBrowserFonts(dir, [{ name: 'Synthetic.ttf', source, sha256: digest('synthetic-font') }]);
  const config = fs.readFileSync(env.FONTCONFIG_FILE, 'utf8');
  assert.ok(config.includes('<dir>' + dir + '/tools/fonts</dir>')); assert.ok(config.includes('<cachedir>' + dir + '/tools/fonts/cache</cachedir>'));
  assert.equal(config.includes('<include'), false); assert.equal(fs.readFileSync(dir + '/tools/fonts/Synthetic.ttf', 'utf8'), 'synthetic-font');
});

test('browser dependencies are pinned independent copies; unsafe names and duplicate destinations fail', t => {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'browser-libs-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = dir + '/source-lib'; fs.writeFileSync(source, 'synthetic');
  const row = { name: 'libsynthetic.so.1', source, sha256: digest('synthetic') };
  const env = prepareBrowserLibraries(dir, [row]);
  assert.equal(fs.readFileSync(env.LD_LIBRARY_PATH + '/' + row.name, 'utf8'), 'synthetic');
  assert.notEqual(fs.statSync(source).ino, fs.statSync(env.LD_LIBRARY_PATH + '/' + row.name).ino);
  for (const [name, rows] of [['unsafe', [{ ...row, name: '../escape' }]], ['duplicate', [row, row]]]) {
    const job = dir + '/' + name; fs.mkdirSync(job); assert.throws(() => prepareBrowserLibraries(job, rows));
  }
});
test('maintenance filename requires an explicit Caddyfile adapter, including loaded wiring', async t => {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'caddy-format-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const a = new SystemdAdapter({ root: '/opt/notify-me-release', caddy: '/opt/notify-me-release/tools/fixed/caddy' }, { configHashes: {} }, dir, {});
  a.override = () => dir + '/proxy.conf'; a.writeOverride(UNITS.proxy, 'b', true);
  assert.match(fs.readFileSync(a.override(), 'utf8'), /maintenance\.Caddyfile --adapter caddyfile/);
  a.properties = async () => ({ ExecStart: '{ path=/opt/notify-me-release/tools/fixed/caddy ; argv[]=/opt/notify-me-release/tools/fixed/caddy run --config /opt/notify-me-release/releases/b/ops/maintenance.Caddyfile ; }', DropInPaths: '' });
  await assert.rejects(() => a.assertWiring(UNITS.proxy, 'b', true, 100), /not effective/);
});
test('systemd empty Job means settled; missing Job and active jobs are not silently settled', async () => {
  const a = new SystemdAdapter({}, {}, '', {});
  a.ctl = async () => 'MainPID=123\nJob=\n'; assert.equal((await a.properties(UNITS.app, 100)).Job, '0');
  a.ctl = async () => 'MainPID=123\n'; assert.equal((await a.properties(UNITS.app, 100)).Job, undefined);
  a.ctl = async () => 'Job=42 /org/freedesktop/systemd1/job/42\n'; assert.notEqual((await a.properties(UNITS.app, 100)).Job, '0');
});
test('rehearsal refuses an existing unit before installing or stopping anything', async () => {
  const target = rehearsalTarget('collision'), a = new RehearsalAdapter(target, {}, target.root + '/jobs/test', { now: () => 0 }), calls = [];
  a.ctl = async (action, args) => { calls.push(action); assert.equal(args[1], '--property=LoadState'); return 'LoadState=loaded\n'; };
  await assert.rejects(() => a.ensureUnused(), /collision/); assert.deepEqual(calls, ['show']);
  a.ctl = async () => 'LoadState=not-found\n'; await a.ensureUnused();
});

test('fixed input can build in a short workspace path; deep Unix socket paths are refused before copying', t => {
  const source = path.resolve('.local/ds030/tests/long-independent-input-directory-for-socket-path-validation');
  fs.mkdirSync(source, { recursive: true }); t.after(() => fs.rmdirSync(source));
  const plan = { job: 'a1', source, workspace: process.cwd(), input: { revision: 'fixed' }, workingBytes: 2 ** 30 };
  assert.equal(validateBuildPlan(plan).parent, path.join(process.cwd(), 'ds030-work/a1'));
  assert.throws(() => validateBuildPlan({ ...plan, workspace: undefined }), /socket path/);
  assert.throws(() => validateBuildPlan({ ...plan, workspace: '/etc' }), /workspace/);
});

test('rehearsal cannot name production paths, units, ports or provider credentials', async () => {
  const target = rehearsalTarget('synthetic');
  assert.match(target.root, /\.local\/ds030\/rehearsals\/synthetic$/);
  assert.notEqual(target.units.app, UNITS.app); assert.notEqual(target.units.proxy, UNITS.proxy);
  assert.throws(() => rehearsalTarget('../escape'));
  const adapter = new RehearsalAdapter(target, {}, path.join(target.root, 'jobs/test'), { now: () => 0 });
  await assert.rejects(() => adapter.ctl('stop', ['unrelated.service'], 100), /forbidden/);
  assert.throws(() => adapter.override('unrelated.service'), /forbidden/);
  assert.throws(() => adapter.validateEnvironment({ FIREBASE_PROJECT_ID: 'forbidden' }), /forbidden/);
  assert.throws(() => adapter.validateEnvironment({ DATABASE_URL: 'file:/existing/db' }), /forbidden/);
  assert.doesNotThrow(() => adapter.validateEnvironment({ NOTIFY_MODE: 'local', NOTIFY_SYNTHETIC_AUTH: '1', NOTIFY_DATABASE_PATH: target.root + '/fixtures/app.sqlite', DATABASE_URL: 'file:' + target.root + '/fixtures/app.sqlite' }));
});

test('scope uses cgroup properties and nice executable rather than a service-only property', () => {
  const args = buildScopeArgs('/synthetic/source', '/synthetic/plan.json', '/synthetic/worker.mjs');
  assert.ok(args.includes('--property=CPUQuota=100%')); assert.ok(args.includes('--property=MemoryMax=2G'));
  assert.equal(args.some(x => x.includes('Nice=')), false);
  const at = args.indexOf('/usr/bin/nice'); assert.ok(at > 0); assert.deepEqual(args.slice(at, at + 4), ['/usr/bin/nice', '-n', '10', '/usr/bin/flock']);
});

test('isolated build has its own home, browser cache and pinned Caddy copy', t => {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'environment-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const tool = path.join(dir, 'input-caddy'); fs.writeFileSync(tool, 'synthetic-binary');
  const job = path.join(dir, 'job'); fs.mkdirSync(job);
  const env = prepareBuildEnvironment(job, { tools: { caddy: { source: tool, sha256: digest('synthetic-binary') } } }, { PATH: '/usr/bin' });
  assert.equal(env.HOME, path.join(job, 'home')); assert.equal(env.PLAYWRIGHT_BROWSERS_PATH, path.join(job, 'browsers'));
  assert.equal(fs.readFileSync(env.NOTIFY_TEST_CADDY_BIN, 'utf8'), 'synthetic-binary');
  assert.notEqual(fs.statSync(tool).ino, fs.statSync(env.NOTIFY_TEST_CADDY_BIN).ino);
  assert.equal(fs.statSync(env.NOTIFY_TEST_CADDY_BIN).mode & 0o777, 0o500);
});
test('unverified or linked tool input cannot enter the build environment', t => {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'tool-reject-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const tool = path.join(dir, 'tool'); fs.writeFileSync(tool, 'synthetic');
  for (const [name, source, hash] of [['bad-hash', tool, '0'.repeat(64)], ['relative', 'relative', digest('synthetic')]]) {
    const job = path.join(dir, name); fs.mkdirSync(job);
    assert.throws(() => prepareBuildEnvironment(job, { tools: { caddy: { source, sha256: hash } } }, {}));
  }
  const link = path.join(dir, 'link'); fs.symlinkSync(tool, link); const job = path.join(dir, 'symlink'); fs.mkdirSync(job);
  assert.throws(() => prepareBuildEnvironment(job, { tools: { caddy: { source: link, sha256: digest('synthetic') } } }, {}));
});
