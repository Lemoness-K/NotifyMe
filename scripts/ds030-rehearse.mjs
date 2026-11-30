import * as fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { command, UNITS } from '../deploy/ds030/lib/systemd.mjs';
import { rehearsalTarget, RehearsalAdapter } from '../deploy/ds030/lib/rehearsal.mjs';
import { atomicJson, digest, id, json, makeManifest, verifyRelease } from '../deploy/ds030/lib/files.mjs';
import { transition } from '../deploy/ds030/lib/transition.mjs';
import { snapshotLive } from './ds030-verify-isolated.mjs';

const script = fileURLToPath(import.meta.url);
const clock = { now: () => Number(fs.readFileSync('/proc/uptime', 'utf8').split(' ')[0]) * 1000, boot: () => fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim() };
function storeAt(dir) { return { read: () => fs.existsSync(dir + '/journal.json') ? json(dir + '/journal.json') : null, save: state => atomicJson(dir + '/journal.json', state) }; }
async function available(port) {
  const s = createServer(); await new Promise((resolve, reject) => { s.once('error', reject); s.listen(port, '127.0.0.1', resolve); });
  await new Promise((resolve, reject) => s.close(e => e ? reject(e) : resolve()));
}
function writeNew(file, text, mode = 0o600) { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); fs.writeFileSync(file, text, { flag: 'wx', mode }); }
const fixtureApp = `import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if (process.env.NOTIFY_MODE !== 'local' || process.env.NOTIFY_SYNTHETIC_AUTH !== '1') process.exit(9);
const server = http.createServer((q,r) => {
 if(q.url === '/internal/health'){r.writeHead(fs.existsSync('failure') ? 503 : 204);r.end();return;}
 const file=path.join(process.cwd(),'dist/web',q.url === '/' ? 'index.html' : q.url.slice(1));
 if(!file.startsWith(process.cwd()+'/dist/web/')){r.writeHead(404);r.end();return;}
 try{r.end(fs.readFileSync(file));}catch{r.writeHead(404);r.end();}
});
server.listen(Number(process.env.NOTIFY_PORT),'127.0.0.1');
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
`;
async function worker(job, scenario) {
  const target = rehearsalTarget(job), dir = target.root + '/jobs/transition', plan = json(dir + '/plan.json'), store = storeAt(dir);
  const adapter = new RehearsalAdapter(target, plan, dir, clock);
  const baseCtl = adapter.ctl.bind(adapter);
  adapter.ctl = async (action, units, deadline) => {
    try { return await baseCtl(action, units, deadline); }
    catch (error) { fs.appendFileSync(dir + '/failures.jsonl', JSON.stringify({ type: 'systemctl', action, units, error: error.message }) + '\n'); throw error; }
  };
  const base = adapter.action.bind(adapter);
  adapter.action = async (name, release, ctx) => {
    try { await base(name, release, ctx); }
    catch (error) { fs.appendFileSync(dir + '/failures.jsonl', JSON.stringify({ type: 'action', name, error: error.message, stack: error.stack }) + '\n'); throw error; }
    if (scenario === 'interrupted' && name === 'candidateApp' && !fs.existsSync(dir + '/crashed.json')) {
      atomicJson(dir + '/crashed.json', { operation: name }); process.exit(71);
    }
  };
  const result = await transition({ plan, store, adapter, clock, resume: Boolean(store.read()) });
  atomicJson(dir + '/result.json', { result: result.result, elapsedMs: result.finished - result.t0, resumes: result.resumes, candidateAttempts: result.candidateAttempts, recoveryAttempts: result.recoveryAttempts, cleanupRequired: result.cleanupRequired });
  if (result.result === 'manual-required' || result.cleanupRequired) throw Error('rehearsal transition failed');
}
async function runCase(scenario, attempt) {
  const job = 'env-' + scenario + '-' + id(attempt), target = rehearsalTarget(job), root = target.root, dir = root + '/jobs/transition';
  if (fs.existsSync(root)) throw Error('rehearsal exists; use new evidence location');
  await available(target.appPort); await available(target.proxyPort);
  await new RehearsalAdapter(target, {}, dir, clock).ensureUnused();
  const before = snapshotLive();
  // A user's manager can inherit secrets. Refuse those names before creating a unit.
  const manager = await command('/usr/bin/env', ['XDG_RUNTIME_DIR=/run/user/' + target.uid, 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/' + target.uid + '/bus', '/usr/bin/systemctl', '--user', 'show-environment'], clock.now() + 5000, clock.now);
  if (manager.split('\n').some(x => /^(NOTIFY_|FIREBASE_|GOOGLE_|DATABASE_URL=|NODE_OPTIONS=|NODE_PATH=|LD_PRELOAD=|LD_LIBRARY_PATH=)/.test(x))) throw Error('manager operating environment forbidden');
  const hashes = {}, owned = new Map(); let adapter;
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  if (fs.realpathSync(root) !== root) throw Error('rehearsal path alias');
  function own(file, text) { if (fs.existsSync(file)) throw Error('rehearsal unit collision'); writeNew(file, text); owned.set(file, digest(text)); hashes[file] = digest(text); }
  try {
    fs.mkdirSync(root + '/tools'); fs.copyFileSync(path.join(target.home, '.local/bin/notify-me-caddy'), root + '/tools/caddy'); fs.chmodSync(root + '/tools/caddy', 0o500);
    const caddyHash = digest(fs.readFileSync(root + '/tools/caddy'));
    const manifests = {};
    for (const release of ['a', 'b']) {
      const base = root + '/releases/' + release;
      writeNew(base + '/dist/server/main.js', fixtureApp);
      writeNew(base + '/dist/web/index.html', '<html><script src="/assets/version.js"></script><body>' + release + '</body></html>');
      writeNew(base + '/dist/web/assets/version.js', '/* synthetic ' + release + ' */');
      writeNew(base + '/package.json', '{"type":"module"}'); writeNew(base + '/node_modules/synthetic/package.json', '{}');
      fs.mkdirSync(base + '/runtime/bin', { recursive: true }); fs.copyFileSync(process.execPath, base + '/runtime/bin/node'); fs.chmodSync(base + '/runtime/bin/node', 0o500);
      writeNew(base + '/ops/Caddyfile', '{\n admin off\n auto_https off\n}\nhttp://127.0.0.1:' + target.proxyPort + ' {\n bind 127.0.0.1\n handle /internal* {\n respond 404\n }\n handle /api/* {\n reverse_proxy 127.0.0.1:' + target.appPort + '\n }\n handle {\n root * ' + base + '/dist/web\n file_server\n }\n}\n');
      writeNew(base + '/ops/maintenance.Caddyfile', '{\n admin off\n auto_https off\n}\nhttp://127.0.0.1:' + target.proxyPort + ' {\n bind 127.0.0.1\n respond "Maintenance" 503\n}\n');
      if (scenario === 'failed' && release === 'b') writeNew(base + '/runtime/failure', 'synthetic');
      // The failure signal belongs to the sealed runtime, never to real data.
      if (scenario === 'failed' && release === 'b') {
        const file = base + '/dist/server/main.js'; fs.writeFileSync(file, fixtureApp.replace("fs.existsSync('failure')", "fs.existsSync('runtime/failure')"));
      }
      makeManifest(base, { id: release, revision: 'synthetic-environment-rehearsal', architecture: process.arch, inputDigest: digest(fixtureApp + scenario + release) });
      manifests[release] = verifyRelease(base).digest;
    }
    writeNew(root + '/fixtures/data.json', '{"latest":"before-transition"}');
    const environment = 'NOTIFY_MODE=local\nNOTIFY_SYNTHETIC_AUTH=1\nNOTIFY_PORT=' + target.appPort + '\nNOTIFY_DATABASE_PATH=' + root + '/fixtures/app.sqlite\nDATABASE_URL=file:' + root + '/fixtures/app.sqlite\n';
    writeNew(root + '/fixtures/environment', environment); hashes[root + '/fixtures/environment'] = digest(environment);
    fs.symlinkSync('releases/a', root + '/selected');
    const plan = { job, from: 'a', to: 'b', generation: 1, approval: { id: '4f080853', scope: 'rehearsal' }, manifests, configHashes: hashes };
    adapter = new RehearsalAdapter(target, plan, dir, clock);
    for (const unit of Object.values(UNITS)) {
      const app = unit === UNITS.app, fragment = adapter.fragment(unit);
      own(fragment, '[Unit]\nDescription=DS-030 synthetic rehearsal\n[Service]\nType=exec\nRestart=on-failure\nRestartSec=1s\nTimeoutStopSec=4s\nKillMode=control-group\nUMask=0077\nCPUQuota=50%\nMemoryMax=256M\nUnsetEnvironment=SSH_AUTH_SOCK GPG_AGENT_INFO NODE_OPTIONS NODE_PATH LD_PRELOAD LD_LIBRARY_PATH\nEnvironment=HOME=' + root + '/fixtures XDG_DATA_HOME=' + root + '/fixtures/caddy-data XDG_CONFIG_HOME=' + root + '/fixtures/caddy-config\nEnvironmentFile=' + root + '/fixtures/environment\n');
      own(fragment + '.d/80-ds030-release.conf', app ? '[Service]\nWorkingDirectory=' + root + '/selected\nExecStart=\nExecStart=' + root + '/selected/runtime/bin/node ' + root + '/selected/dist/server/main.js\n' : '[Service]\nExecStart=\nExecStart=' + root + '/tools/caddy run --config ' + root + '/selected/ops/Caddyfile --adapter caddyfile\n');
    }
    atomicJson(dir + '/plan.json', plan);
    await adapter.ctl('daemon-reload', [], clock.now() + 10000);
    await adapter.ctl('start', [UNITS.app, UNITS.proxy], clock.now() + 15000);
    await adapter.waitHealthy('a', true, { deadline: clock.now() + 15000, remaining: () => 1000 });
    // Synthetic data created after A startup must survive B and recovery.
    fs.writeFileSync(root + '/fixtures/data.json', '{"latest":"after-A-start"}');
    const latestHash = digest(fs.readFileSync(root + '/fixtures/data.json'));
    const launch = [
      'XDG_RUNTIME_DIR=/run/user/' + target.uid, 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/' + target.uid + '/bus',
      '/usr/bin/systemd-run', '--user', '--unit=ds030-rehearsal-' + job + '-coordinator', '--wait', '--collect', '--quiet',
      '--property=Type=exec', '--property=Restart=on-failure', '--property=RestartSec=1s',
      '--property=StartLimitIntervalSec=300s', '--property=StartLimitBurst=2', '--property=CPUQuota=50%', '--property=MemoryMax=512M',
      '/usr/bin/flock', '-n', root + '/target.lock', process.execPath, script, '--worker', job, scenario,
    ];
    await command('/usr/bin/env', launch, clock.now() + 330000, clock.now);
    const result = json(dir + '/result.json'), expected = scenario === 'success' ? 'applied' : 'rolled-back';
    if (result.result !== expected || result.elapsedMs > 300000 || result.candidateAttempts !== 1 || result.resumes !== (scenario === 'interrupted' ? 1 : 0) || digest(fs.readFileSync(root + '/fixtures/data.json')) !== latestHash) throw Error('rehearsal result mismatch');
    const selected = scenario === 'success' ? 'b' : 'a';
    if (await adapter.selected() !== selected || !await adapter.check(selected, true, clock.now() + 10000)) throw Error('rehearsal final health failed');
    // Restart only test units after temporary drop-ins disappeared: selected must persist.
    await adapter.ctl('restart', [UNITS.app, UNITS.proxy], clock.now() + 15000);
    await adapter.waitHealthy(selected, true, { deadline: clock.now() + 15000, remaining: () => 1000 });
    for (const unit of Object.values(UNITS)) if (fs.existsSync(adapter.override(unit))) throw Error('rehearsal override retained');
    if (digest(fs.readFileSync(root + '/tools/caddy')) !== caddyHash) throw Error('rehearsal tool changed');
    atomicJson(root + '/evidence/result.json', { scenario, ...result, selected, syntheticLatestPreserved: true, testUnitRestartVerified: true, hostRebootPerformed: false, caddyHash, architecture: process.arch });
    console.log(JSON.stringify({ scenario, ...result, selected }));
  } finally {
    if (adapter) {
      const createdUnits = Object.values(UNITS).filter(unit => owned.has(adapter.fragment(unit)));
      if (createdUnits.length) await adapter.ctl('stop', createdUnits, clock.now() + 15000);
      for (const unit of Object.values(UNITS)) {
        const file = adapter.override(unit), evidence = dir + '/' + unit + '.override.json';
        if (fs.existsSync(file)) { if (!fs.existsSync(evidence) || digest(fs.readFileSync(file)) !== json(evidence).hash) throw Error('rehearsal cleanup drift'); fs.unlinkSync(file); }
      }
      for (const [file, hash] of owned) { if (digest(fs.readFileSync(file)) !== hash) throw Error('rehearsal cleanup drift'); fs.unlinkSync(file); }
      await adapter.ctl('daemon-reload', [], clock.now() + 10000);
      if (createdUnits.length) await adapter.ctl('reset-failed', createdUnits, clock.now() + 10000).catch(() => {});
    }
    const unchanged = snapshotLive().fingerprint === before.fingerprint;
    atomicJson(root + '/evidence/live-unchanged.json', { usedServiceUnchanged: unchanged });
    if (!unchanged) throw Error('operating service changed or unverified');
  }
}
const [mode, job, scenario] = process.argv.slice(2);
try {
  if (mode === '--worker' && ['success', 'failed', 'interrupted'].includes(scenario) && job?.startsWith('env-' + scenario + '-')) await worker(job, scenario);
  else if (mode === '--run' && (!scenario || ['success', 'failed', 'interrupted'].includes(scenario))) { const attempt = id(job ?? randomUUID().slice(0, 8)); for (const item of scenario ? [scenario] : ['success', 'failed', 'interrupted']) await runCase(item, attempt); }
  else throw Error('usage: --run');
} catch (error) { console.error('DS-030 rehearsal: ' + error.message); process.exitCode = 1; }
