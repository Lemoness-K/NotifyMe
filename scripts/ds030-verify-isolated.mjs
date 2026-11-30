import * as fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { atomicJson, copyInput, digest, id, json, separate } from '../deploy/ds030/lib/files.mjs';

export function cleanEnvironment(env) {
  if (Object.keys(env).some(k => /^(NOTIFY_|FIREBASE_|GOOGLE_APPLICATION_CREDENTIALS$|DATABASE_URL$)/.test(k))) throw Error('operating or provider environment forbidden');
  return { PATH: path.dirname(process.execPath) + ':/usr/local/bin:/usr/bin:/bin', HOME: os.homedir(), LANG: 'C.UTF-8', TZ: 'UTC' };
}
function ctl() {
  const uid = process.getuid();
  const result = spawnSync('/usr/bin/systemctl', ['--user', 'show', 'notify-me.service', 'notify-me-proxy.service', '--property=Id,MainPID,ActiveState,ActiveEnterTimestamp,WorkingDirectory'], { env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), XDG_RUNTIME_DIR: '/run/user/' + uid, DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/' + uid + '/bus' }, encoding: 'utf8', timeout: 5_000 });
  if (result.status !== 0) throw Error('cannot identify used services');
  const groups = result.stdout.trim().split(/\n\s*\n/).map(g => Object.fromEntries(g.split('\n').map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; })));
  if (groups.length !== 2 || groups.some(g => g.ActiveState !== 'active' || !/^[1-9][0-9]*$/.test(g.MainPID))) throw Error('used services not identified');
  return groups;
}
export function snapshotLive() {
  const services = ctl(), app = services.find(x => x.Id === 'notify-me.service');
  const cwd = fs.realpathSync('/proc/' + app.MainPID + '/cwd');
  const caddy = fs.readFileSync(path.join(os.homedir(), '.config/notify-me/Caddyfile'), 'utf8');
  const root = caddy.match(/^\s*root\s+\*\s+"?([^"\n]+?)"?\s*$/m)?.[1];
  if (!root || !path.isAbsolute(root)) throw Error('static root not identified');
  const web = fs.realpathSync(root), index = fs.readFileSync(path.join(web, 'index.html'));
  const assets = [...index.toString().matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)].map(x => x[1].replace(/^\//, ''));
  const hashes = { index: digest(index), config: digest(caddy) };
  for (const asset of assets) { const file = fs.realpathSync(path.join(web, asset)); if (!file.startsWith(web + '/')) throw Error('asset path escape'); hashes[asset] = digest(fs.readFileSync(file)); }
  const env = Object.fromEntries(fs.readFileSync('/proc/' + app.MainPID + '/environ', 'utf8').split('\0').filter(x => x.includes('=')).map(x => { const n = x.indexOf('='); return [x.slice(0, n), x.slice(n + 1)]; }));
  if (!env.NOTIFY_DATABASE_PATH || !env.DATABASE_URL?.startsWith('file:')) throw Error('persistent target not identified');
  const db = fs.realpathSync(env.NOTIFY_DATABASE_PATH), db2 = fs.realpathSync(env.DATABASE_URL.slice(5).split('?')[0]);
  if (db !== db2) throw Error('persistent targets differ');
  return { fingerprint: digest(JSON.stringify({ services, cwd, web, hashes, database: db, deleteJournal: env.NOTIFY_DELETE_JOURNAL_PATH })), protectedPaths: [path.join(cwd, 'dist'), path.join(cwd, 'node_modules'), web, path.dirname(db), ...['NOTIFY_OPS_STATE_DIRECTORY', 'NOTIFY_OPS_ARCHIVES', 'NOTIFY_OPS_AUTHORITY_MOUNT'].flatMap(k => env[k] ? [env[k]] : [])] };
}
export function resourceGuard() {
  const mem = Number(fs.readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+)/m)?.[1]) * 1024;
  if (!(mem >= 3 * 1024 ** 3)) throw Error('insufficient available memory');
  const group = fs.readFileSync('/proc/self/cgroup', 'utf8').trim().split('\n').find(x => x.startsWith('0::'))?.slice(3);
  if (!group) throw Error('cgroup v2 required');
  const base = path.join('/sys/fs/cgroup', group);
  const cpu = fs.readFileSync(path.join(base, 'cpu.max'), 'utf8').trim().split(/\s+/);
  const memory = fs.readFileSync(path.join(base, 'memory.max'), 'utf8').trim();
  if (cpu[0] === 'max' || Number(cpu[0]) / Number(cpu[1]) > 1 || memory === 'max' || Number(memory) > 2 * 1024 ** 3 || os.getPriority() < 10) throw Error('build resource limits not applied');
}
export function validateBuildPlan(plan) {
  id(plan.job);
  if (!path.isAbsolute(plan.source) || !plan.input?.revision || !Number.isSafeInteger(plan.workingBytes) || plan.workingBytes < 1024 ** 3) throw Error('explicit build input/space estimate required');
  const source = fs.realpathSync(plan.source), parent = path.join(source, '.local/ds030', plan.job);
  return { source, parent, output: path.join(parent, 'source') };
}
function run(args) {
  if (args.length !== 3 || !['--plan', '--worker'].includes(args[0]) || args[1] !== '--file') throw Error('usage: --plan --file <explicit-plan.json>');
  const planFile = fs.realpathSync(args[2]), plan = json(planFile), paths = validateBuildPlan(plan), env = cleanEnvironment(process.env);
  const { source, parent, output } = paths;
  if (args[0] === '--plan') {
    const live = snapshotLive(); for (const p of live.protectedPaths) separate(output, p);
    fs.mkdirSync(path.join(source, '.local/ds030'), { recursive: true, mode: 0o700 });
    if (fs.realpathSync(path.join(source, '.local/ds030')) !== path.join(source, '.local/ds030')) throw Error('workspace alias');
    const result = spawnSync('/usr/bin/systemd-run', ['--user', '--scope', '--quiet', '--property=CPUQuota=100%', '--property=MemoryMax=2G', '--property=Nice=10', '/usr/bin/flock', '-n', path.join(source, '.local/ds030/build.lock'), process.execPath, path.resolve(process.argv[1]), '--worker', '--file', planFile], { stdio: 'inherit', env: { ...env, XDG_RUNTIME_DIR: '/run/user/' + process.getuid(), DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/' + process.getuid() + '/bus' } });
    if (result.status !== 0) throw Error('isolated build failed'); return;
  }
  resourceGuard(); const before = snapshotLive();
  if (fs.existsSync(parent)) throw Error('job workspace exists');
  const stat = fs.statfsSync(path.dirname(parent)); if (stat.bavail * stat.bsize < plan.workingBytes + 1024 ** 3) throw Error('insufficient disk space');
  fs.mkdirSync(parent, { mode: 0o700 }); copyInput(source, output, plan.input, before.protectedPaths);
  const tmp = path.join(parent, 'tmp'); fs.mkdirSync(tmp); env.TMPDIR = tmp; env.npm_config_cache = path.join(parent, 'npm-cache');
  let status = 'failed';
  try {
    for (const argv of [['npm', 'ci'], ['npm', 'run', 'verify:u1']]) {
      const result = spawnSync('/usr/bin/timeout', ['--signal=TERM', '--kill-after=5s', '15m', ...argv], { cwd: output, env, stdio: 'inherit' });
      if (result.status !== 0) throw Error('verification command failed');
    }
    status = 'passed';
  } finally {
    let unchanged = false;
    try { unchanged = snapshotLive().fingerprint === before.fingerprint; }
    finally { atomicJson(path.join(parent, 'evidence/verification.json'), { job: plan.job, inputDigest: digest(JSON.stringify(plan.input)), status, usedServiceUnchanged: unchanged }); }
    if (!unchanged) throw Error('used service changed or could not be checked');
  }
  console.log(JSON.stringify({ job: plan.job, result: status, usedServiceUnchanged: true }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { run(process.argv.slice(2)); } catch (error) { console.error('DS-030: ' + (/^[a-zA-Z0-9 :_-]{1,160}$/.test(error.message) ? error.message : 'invalid input or operation')); process.exitCode = 1; }
}
