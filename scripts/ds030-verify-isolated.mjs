import * as fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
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
  const source = fs.realpathSync(plan.source), workspace = plan.workspace === undefined ? source : fs.realpathSync(plan.workspace);
  if (plan.workspace !== undefined && workspace !== path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) throw Error('build workspace forbidden');
  const parent = path.join(workspace, 'ds030-work', plan.job), output = path.join(parent, 'source');
  if (Buffer.byteLength(path.join(output, '.u1-db-u5-XXXXXX/state/operations.sock')) >= 108 || output.split(path.sep).some(part => part.startsWith('.'))) throw Error('Unix socket path or hidden static serving path invalid; use short job and workspace');
  return { source, workspace, parent, output };
}
export function prepareBrowserLibraries(parent, rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw Error('explicit browser libraries required');
  const names = new Set();
  for (const row of rows) {
    if (!/^lib[A-Za-z0-9_+.-]+\.so(?:\.\d+)*$/.test(row.name) || names.has(row.name)) throw Error('browser library name forbidden'); names.add(row.name);
    if (!path.isAbsolute(row.source) || !/^[a-f0-9]{64}$/.test(row.sha256)) throw Error('pinned browser library required');
  }
  const tools = path.join(parent, 'tools'); if (!fs.existsSync(tools)) fs.mkdirSync(tools, { mode: 0o700 });
  if (fs.realpathSync(tools) !== tools) throw Error('browser tools alias');
  const folder = path.join(tools, 'browser-libs'); fs.mkdirSync(folder, { mode: 0o700 });
  for (const row of rows) {
    const fd = fs.openSync(row.source, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    let bytes; try { const st = fs.fstatSync(fd); if (!st.isFile() || st.nlink !== 1 || st.size > 64 * 1024 ** 2) throw Error('regular bounded library required'); bytes = fs.readFileSync(fd); } finally { fs.closeSync(fd); }
    if (digest(bytes) !== row.sha256) throw Error('browser library hash mismatch');
    fs.writeFileSync(path.join(folder, row.name), bytes, { flag: 'wx', mode: 0o500 });
  }
  return { LD_LIBRARY_PATH: folder };
}
export function prepareBrowserFonts(parent, rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw Error('explicit browser fonts required');
  const names = new Set();
  for (const row of rows) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:ttf|otf|ttc)$/.test(row.name) || names.has(row.name) || !path.isAbsolute(row.source) || !/^[a-f0-9]{64}$/.test(row.sha256)) throw Error('pinned font name required'); names.add(row.name);
  }
  const tools = path.join(parent, 'tools'); if (!fs.existsSync(tools)) fs.mkdirSync(tools, { mode: 0o700 });
  if (fs.realpathSync(tools) !== tools) throw Error('font tools alias');
  const folder = path.join(tools, 'fonts'); fs.mkdirSync(folder, { mode: 0o700 });
  for (const row of rows) {
    const fd = fs.openSync(row.source, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    let bytes; try { const st = fs.fstatSync(fd); if (!st.isFile() || st.nlink !== 1 || st.size > 64 * 1024 ** 2) throw Error('regular bounded font required'); bytes = fs.readFileSync(fd); } finally { fs.closeSync(fd); }
    if (digest(bytes) !== row.sha256) throw Error('font hash mismatch'); fs.writeFileSync(path.join(folder, row.name), bytes, { flag: 'wx', mode: 0o400 });
  }
  fs.mkdirSync(path.join(folder, 'cache'), { mode: 0o700 });
  const xml = value => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
  const config = '<fontconfig><dir>' + xml(folder) + '</dir><cachedir>' + xml(path.join(folder, 'cache')) + '</cachedir></fontconfig>\n';
  const file = path.join(folder, 'fonts.conf'); fs.writeFileSync(file, config, { flag: 'wx', mode: 0o400 });
  return { FONTCONFIG_FILE: file, FONTCONFIG_PATH: folder };
}
export function prepareBuildEnvironment(parent, plan, base) {
  const env = { ...base, HOME: path.join(parent, 'home'), TMPDIR: path.join(parent, 'tmp'), npm_config_cache: path.join(parent, 'npm-cache'), PLAYWRIGHT_BROWSERS_PATH: path.join(parent, 'browsers') };
  for (const dir of [env.HOME, env.TMPDIR]) fs.mkdirSync(dir, { mode: 0o700 });
  if (plan.tools !== undefined) {
    if (!plan.tools || Object.keys(plan.tools).some(k => !['caddy', 'browserLibraries', 'browserFonts'].includes(k))) throw Error('unknown build tool');
    const tool = plan.tools.caddy;
    if (!tool || !path.isAbsolute(tool.source) || !/^[a-f0-9]{64}$/.test(tool.sha256)) throw Error('explicit tool hash required');
    const st = fs.lstatSync(tool.source);
    if (!st.isFile() || st.nlink !== 1) throw Error('independent regular tool required');
    const fd = fs.openSync(tool.source, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    let bytes; try { bytes = fs.readFileSync(fd); } finally { fs.closeSync(fd); }
    if (digest(bytes) !== tool.sha256) throw Error('build tool hash mismatch');
    const dest = path.join(parent, 'tools'); fs.mkdirSync(dest, { mode: 0o700 });
    env.NOTIFY_TEST_CADDY_BIN = path.join(dest, 'caddy'); fs.writeFileSync(env.NOTIFY_TEST_CADDY_BIN, bytes, { flag: 'wx', mode: 0o500 });
    if (plan.tools.browserLibraries !== undefined) Object.assign(env, prepareBrowserLibraries(parent, plan.tools.browserLibraries));
    if (plan.tools.browserFonts !== undefined) Object.assign(env, prepareBrowserFonts(parent, plan.tools.browserFonts));
  }
  return env;
}
export function buildScopeArgs(source, planFile, worker, unit = 'ds030-verify-' + randomUUID() + '.scope') {
  if (!/^ds030-verify-[A-Za-z0-9_-]+\.scope$/.test(unit)) throw Error('build scope forbidden');
  return ['--user', '--scope', '--quiet', '--unit=' + unit, '--property=CPUQuota=100%', '--property=MemoryMax=2G', '/usr/bin/nice', '-n', '10', '/usr/bin/flock', '-n', path.join(source, '.local/ds030/build.lock'), process.execPath, worker, '--worker', '--file', planFile];
}
export async function cleanupBuildScope(unit, invoke = args => spawnSync('/usr/bin/systemctl', args, { encoding: 'utf8', timeout: 5000, env: { PATH: '/usr/bin:/bin', XDG_RUNTIME_DIR: '/run/user/' + process.getuid(), DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/' + process.getuid() + '/bus' } })) {
  if (!/^ds030-verify-[A-Za-z0-9_-]+\.scope$/.test(unit)) throw Error('build scope forbidden');
  const inspect = () => {
    const r = invoke(['--user', 'show', unit, '--property=LoadState,ActiveState']); if (r.status !== 0) throw Error('cannot inspect build scope');
    return Object.fromEntries(r.stdout.trim().split('\n').map(line => { const n = line.indexOf('='); return [line.slice(0, n), line.slice(n + 1)]; }));
  };
  let state = inspect(); if (state.LoadState === 'not-found') return;
  if (state.LoadState !== 'loaded') throw Error('unexpected build scope state');
  invoke(['--user', 'stop', '--no-block', unit]); const start = performance.now(); let killed = false;
  while (performance.now() - start < 5000) {
    state = inspect(); if (state.LoadState === 'not-found' || ['inactive', 'failed'].includes(state.ActiveState)) return;
    if (!killed && performance.now() - start >= 1000) { invoke(['--user', 'kill', '--kill-whom=all', '--signal=SIGKILL', unit]); killed = true; }
    await sleep(100);
  }
  throw Error('build scope cleanup failed');
}
async function run(args) {
  if (args.length !== 3 || !['--plan', '--worker'].includes(args[0]) || args[1] !== '--file') throw Error('usage: --plan --file <explicit-plan.json>');
  const planFile = fs.realpathSync(args[2]), plan = json(planFile), paths = validateBuildPlan(plan); let env = cleanEnvironment(process.env);
  const { source, workspace, parent, output } = paths;
  if (args[0] === '--plan') {
    const live = snapshotLive(); for (const p of live.protectedPaths) separate(output, p);
    fs.mkdirSync(path.join(workspace, '.local/ds030'), { recursive: true, mode: 0o700 });
    if (fs.realpathSync(path.join(workspace, '.local/ds030')) !== path.join(workspace, '.local/ds030')) throw Error('workspace alias');
    fs.mkdirSync(path.join(workspace, 'ds030-work'), { recursive: true, mode: 0o700 });
    if (fs.realpathSync(path.join(workspace, 'ds030-work')) !== path.join(workspace, 'ds030-work')) throw Error('workspace alias');
    const unit = 'ds030-verify-' + plan.job + '-' + randomUUID() + '.scope'; let result;
    try { result = spawnSync('/usr/bin/systemd-run', buildScopeArgs(workspace, planFile, path.resolve(process.argv[1]), unit), { stdio: 'inherit', env: { ...env, XDG_RUNTIME_DIR: '/run/user/' + process.getuid(), DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/' + process.getuid() + '/bus' } }); }
    finally { await cleanupBuildScope(unit); if (snapshotLive().fingerprint !== live.fingerprint) throw Error('used service changed or could not be checked'); }
    if (result.status !== 0) throw Error('isolated build failed'); return;
  }
  resourceGuard(); const before = snapshotLive();
  if (fs.existsSync(parent)) throw Error('job workspace exists');
  const stat = fs.statfsSync(path.dirname(parent)); if (stat.bavail * stat.bsize < plan.workingBytes + 1024 ** 3) throw Error('insufficient disk space');
  fs.mkdirSync(parent, { mode: 0o700 }); copyInput(source, output, plan.input, before.protectedPaths);
  let status = 'failed';
  try {
    env = prepareBuildEnvironment(parent, plan, env);
    if (plan.prepareBrowser !== undefined && typeof plan.prepareBrowser !== 'boolean') throw Error('invalid browser preparation');
    const commands = [['npm', 'ci'], ...(plan.prepareBrowser ? [['npx', '--no-install', 'playwright', 'install', 'chromium']] : []), ['npm', 'run', 'verify:u1']];
    for (const argv of commands) {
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
  try { await run(process.argv.slice(2)); } catch (error) { console.error('DS-030: ' + (/^[a-zA-Z0-9 :_-]{1,160}$/.test(error.message) ? error.message : 'invalid input or operation')); process.exitCode = 1; }
}
