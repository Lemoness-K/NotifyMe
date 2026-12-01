import * as fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { atomicJson, digest, id, inside, json, verifyRelease } from './files.mjs';

export const UNITS = Object.freeze({ app: 'notify-me.service', proxy: 'notify-me-proxy.service' });
export function trusted(file) {
  let p = path.resolve(file);
  for (;;) {
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink() || st.uid !== 0 || st.mode & 0o022) throw Error('untrusted installed path');
    if (p === path.dirname(p)) break; p = path.dirname(p);
  }
}
export function loadProfile(file = '/var/lib/notify-me-release/profile.json') {
  if (file !== '/var/lib/notify-me-release/profile.json') throw Error('profile path forbidden');
  trusted(file); const p = json(file);
  if (p.root !== '/opt/notify-me-release' || p.state !== '/var/lib/notify-me-release' || !Number.isSafeInteger(p.uid) || p.uid < 1 || !/^[a-z_][a-z0-9_-]*$/.test(p.user) || p.home !== '/home/' + p.user) throw Error('invalid target profile');
  const account = spawnSync('/usr/bin/getent', ['passwd', p.user], { encoding: 'utf8', timeout: 2_000, env: { PATH: '/usr/bin:/bin' } });
  const fields = (account.stdout ?? '').trim().split(':');
  if (account.status !== 0 || Number(fields[2]) !== p.uid || fields[5] !== p.home) throw Error('target account mismatch');
  id(p.controlId); trusted(p.caddy); trusted(p.node);
  if (!/^\/opt\/notify-me-release\/tools\/[A-Za-z0-9_-]+\/caddy$/.test(p.caddy) || !/^\/opt\/notify-me-release\/tools\/[A-Za-z0-9_-]+\/node$/.test(p.node)) throw Error('tool path forbidden');
  if (digest(fs.readFileSync(p.caddy)) !== p.caddyHash || digest(fs.readFileSync(p.node)) !== p.nodeHash) throw Error('tool hash mismatch');
  if (p.database !== path.resolve(p.database) || typeof p.deleteJournal !== 'string' || p.deleteJournal !== path.resolve(p.deleteJournal) || p.deleteJournal === p.database || !Array.isArray(p.environmentFiles) || p.environmentFiles.some(f => !f.startsWith(p.home + '/.config/notify-me/'))) throw Error('invalid persistent references');
  return p;
}
export function unloadedReset(unit) { return { exitCode: 1, stderr: 'Failed to reset failed state of unit ' + unit + ': Unit ' + unit + ' not loaded.' }; }
function runtimeDirectory(dir) {
  if (!path.isAbsolute(dir) || path.resolve(dir) !== dir) throw Error('canonical runtime directory required');
  let parent = fs.openSync('/', fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    for (const part of dir.split('/').filter(Boolean)) {
      const file = '/proc/self/fd/' + parent + '/' + part;
      let next;
      try { next = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        fs.mkdirSync(file, { mode: 0o700 });
        next = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
        try {
          if (fs.fstatSync(next).uid !== process.getuid()) throw Error('runtime directory ownership changed');
          fs.fchmodSync(next, 0o755);
        } catch (error) { fs.closeSync(next); throw error; }
      }
      fs.closeSync(parent); parent = next;
    }
    return parent;
  } catch (error) { fs.closeSync(parent); throw error; }
}
export function writeReadableUnitFile(file, text, previous = null) {
  const dir = runtimeDirectory(path.dirname(file)), base = '/proc/self/fd/' + dir + '/';
  const target = base + path.basename(file), tmp = target + '.' + randomUUID() + '.tmp';
  try {
    let existing;
    try { existing = fs.openSync(target, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (existing !== undefined) {
      try { const st = fs.fstatSync(existing); if (!st.isFile() || st.nlink !== 1 || digest(fs.readFileSync(existing)) !== previous) throw Error('runtime configuration drift'); }
      finally { fs.closeSync(existing); }
    }
    const fd = fs.openSync(tmp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
    try { fs.writeFileSync(fd, text); fs.fchmodSync(fd, 0o644); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, target); fs.fsyncSync(dir);
  } finally {
    try { fs.unlinkSync(tmp); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    finally { fs.closeSync(dir); }
  }
  const st = fs.lstatSync(file);
  return { path: file, ino: st.ino, dev: st.dev, sha256: digest(text) };
}
export function command(file, args, deadline, now = () => performance.now(), allowedFailure = null) {
  const remaining = Math.floor(deadline - now());
  if (remaining <= 0) return Promise.reject(Error('command deadline'));
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin', LANG: 'C.UTF-8' } });
    let out = '', bytes = 0, stderr = '', stderrBytes = 0, timedOut = false;
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} };
    const timer = setTimeout(() => { timedOut = true; kill(); }, remaining);
    const collect = b => { bytes += b.length; if (bytes > 2_000_000) kill(); else out += b.toString(); };
    child.stdout.on('data', collect); child.stderr.on('data', b => { stderrBytes += b.length; if (stderrBytes > 16_384) kill(); else stderr += b.toString(); });
    child.on('error', () => { clearTimeout(timer); reject(Error('command spawn failed')); });
    child.on('close', code => { clearTimeout(timer); const benign = allowedFailure && code === allowedFailure.exitCode && stderr.trim() === allowedFailure.stderr; if (timedOut || code !== 0 && !benign || bytes > 2_000_000 || stderrBytes > 16_384) reject(Error(timedOut ? 'command deadline' : 'command failed')); else resolve(out); });
  });
}
export class SystemdAdapter {
  constructor(profile, plan, jobDir, clock) { this.p = profile; this.plan = plan; this.dir = jobDir; this.clock = clock; this.releases = {}; }
  now = () => this.clock.now();
  async ctl(action, units, deadline) {
    if (!['show', 'list-jobs', 'cancel', 'stop', 'start', 'restart', 'reset-failed', 'daemon-reload'].includes(action)) throw Error('systemctl action forbidden');
    if (!['show', 'list-jobs', 'cancel', 'daemon-reload'].includes(action) && units.some(u => !Object.values(UNITS).includes(u))) throw Error('unit forbidden');
    const run = (targets, policy = null) => command('/usr/sbin/runuser', ['-u', this.p.user, '--', '/usr/bin/env', 'LANG=C.UTF-8', 'LC_ALL=C.UTF-8', 'XDG_RUNTIME_DIR=/run/user/' + this.p.uid, 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/' + this.p.uid + '/bus', '/usr/bin/systemctl', '--user', action, ...targets], deadline, this.now, policy);
    if (action === 'reset-failed') { for (const unit of units) await run([unit], unloadedReset(unit)); return ''; }
    return run(units);
  }
  async properties(unit, deadline) {
    const raw = await this.ctl('show', [unit, '--property=MainPID,ActiveState,SubState,ExecStart,WorkingDirectory,Job,DropInPaths,FragmentPath'], deadline);
    const props = Object.fromEntries(raw.trim().split('\n').map(x => { const at = x.indexOf('='); return [x.slice(0, at), x.slice(at + 1)]; }));
    if (props.Job === '') props.Job = '0'; return props;
  }
  async selected() {
    const target = fs.readlinkSync(path.join(this.p.root, 'selected'));
    if (!/^releases\/[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(target)) throw Error('invalid selected path');
    return target.slice(9);
  }
  async preflight() {
    const { p, plan } = this;
    if (!plan.approval?.id || plan.approval.scope !== 'service-transition' || plan.profileHash !== digest(fs.readFileSync('/var/lib/notify-me-release/profile.json'))) throw Error('approval/profile missing');
    if (await this.selected() !== plan.from || plan.from === plan.to) throw Error('selection changed');
    for (const release of [plan.from, plan.to]) {
      id(release); const root = path.join(p.root, 'releases', release); trusted(root);
      const result = verifyRelease(root, plan.manifests[release]);
      if (result.manifest.architecture !== process.arch) throw Error('architecture mismatch');
      for (const entry of result.manifest.files) { const file = path.join(root, entry.path); trusted(path.dirname(file)); if (fs.lstatSync(file).uid !== 0 || fs.statSync(file).mode & 0o022) throw Error('release ownership'); }
      this.releases[release] = result;
      const config = fs.readFileSync(path.join(root, 'ops/Caddyfile'), 'utf8');
      if (!config.includes('admin off') || !config.includes(root + '/dist/web') || !config.includes('127.0.0.1:3443')) throw Error('proxy configuration mismatch');
      const maintenance = fs.readFileSync(path.join(root, 'ops/maintenance.Caddyfile'), 'utf8');
      if (!maintenance.includes('admin off') || !/respond[^\n]*\b503\b/.test(maintenance) || /reverse_proxy|file_server/.test(maintenance)) throw Error('maintenance configuration mismatch');
    }
    const deadline = this.now() + 30_000;
    this.assertConfig();
    if (!Object.keys(plan.configHashes).length || !plan.baselineVerified) throw Error('verified rollback/configuration evidence required');
    for (const unit of Object.values(UNITS)) {
      if (fs.existsSync(this.override(unit))) throw Error('pending runtime override');
      const props = await this.properties(unit, deadline); if (props.Job !== '0' || props.ActiveState !== 'active') throw Error('unit not settled');
      if (props.FragmentPath !== this.p.home + '/.config/systemd/user/' + unit || (props.DropInPaths ?? '').split(' ').filter(Boolean).some(f => !plan.configHashes[f])) throw Error('untracked loaded configuration');
    }
    if (!await this.check(plan.from, true, deadline) && !(plan.initial && plan.initialBaselineAcknowledged && await this.check(plan.from, true, deadline, true))) throw Error('baseline not healthy');
  }
  assertConfig() {
    const allowed = new Set([...this.p.environmentFiles, this.p.home + '/.config/notify-me/Caddyfile', ...Object.values(UNITS).flatMap(u => [this.p.home + '/.config/systemd/user/' + u, this.p.home + '/.config/systemd/user/' + u + '.d/20-operations.conf', this.p.home + '/.config/systemd/user/' + u + '.d/80-ds030-release.conf'])]);
    for (const [file, expected] of Object.entries(this.plan.configHashes)) if (!allowed.has(file) || !/^[a-f0-9]{64}$/.test(expected) || digest(fs.readFileSync(file)) !== expected) throw Error('configuration drift');
    const required = [...this.p.environmentFiles, this.p.home + '/.config/notify-me/Caddyfile', ...Object.values(UNITS).flatMap(u => [this.p.home + '/.config/systemd/user/' + u, this.p.home + '/.config/systemd/user/' + u + '.d/80-ds030-release.conf'])];
    if (required.some(f => !this.plan.configHashes[f])) throw Error('persistent release wiring missing');
    this.assertPersistent();
  }
  assertPersistent() {
    const base = this.p.root + '/selected';
    for (const unit of Object.values(UNITS)) {
      const file = this.p.home + '/.config/systemd/user/' + unit + '.d/80-ds030-release.conf';
      const lines = fs.readFileSync(file, 'utf8').split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('#'));
      const expected = unit === UNITS.app ? ['[Service]', 'WorkingDirectory=' + base, 'ExecStart=', 'ExecStart=' + base + '/runtime/bin/node ' + base + '/dist/server/main.js'] : ['[Service]', 'ExecStart=', 'ExecStart=' + this.p.caddy + ' run --config ' + base + '/ops/Caddyfile --adapter caddyfile'];
      if (JSON.stringify(lines) !== JSON.stringify(expected)) throw Error('persistent selection wiring mismatch');
    }
  }
  async assertWiring(unit, release, maintenance, deadline) {
    const props = await this.properties(unit, deadline), root = path.join(this.p.root, 'releases', release);
    const bin = unit === UNITS.app ? root + '/runtime/bin/node' : this.p.caddy;
    const arg = unit === UNITS.app ? root + '/dist/server/main.js' : '--config ' + root + '/ops/' + (maintenance ? 'maintenance.Caddyfile' : 'Caddyfile');
    if (!props.ExecStart?.includes('path=' + bin + ' ;') || !props.ExecStart.includes(arg) || props.ExecStart.includes('--resume') || unit === UNITS.app && props.WorkingDirectory !== root || unit === UNITS.proxy && !props.ExecStart.includes('--adapter caddyfile')) throw Error('runtime override not effective');
    for (const file of (props.DropInPaths ?? '').split(' ').filter(Boolean)) if (file !== this.override(unit) && !this.plan.configHashes[file]) throw Error('untracked loaded configuration');
  }
  override(unit) { return '/run/user/' + this.p.uid + '/systemd/user/' + unit + '.d/90-ds030-transition.conf'; }
  writeOverride(unit, release, maintenance = false) {
    const root = path.join(this.p.root, 'releases', id(release));
    const start = unit === UNITS.app ? root + '/runtime/bin/node ' + root + '/dist/server/main.js' : this.p.caddy + ' run --config ' + root + '/ops/' + (maintenance ? 'maintenance.Caddyfile' : 'Caddyfile') + ' --adapter caddyfile';
    const text = '[Unit]\nStartLimitIntervalSec=300s\nStartLimitBurst=2\n[Service]\n' + (unit === UNITS.app ? 'WorkingDirectory=' + root + '\n' : '') + 'ExecStart=\nExecStart=' + start + '\nTimeoutStartSec=4s\nTimeoutStopSec=4s\nSendSIGKILL=yes\nKillMode=control-group\nRestartSec=1s\n';
    const file = this.override(unit), evidence = path.join(this.dir, unit + '.override.json');
    const previous = fs.existsSync(evidence) ? json(evidence).hash : null;
    writeReadableUnitFile(file, text, previous);
    atomicJson(evidence, { hash: digest(text) });
  }
  async cancel(context) {
    if (await this.check(this.plan.from, true, context.deadline)) return;
    const jobs = await this.ctl('list-jobs', ['--no-legend', '--no-pager'], context.deadline);
    for (const line of jobs.trim().split('\n')) { const cols = line.trim().split(/\s+/); if (Object.values(UNITS).includes(cols[1]) && /^\d+$/.test(cols[0])) await this.ctl('cancel', [cols[0]], context.deadline); }
    await this.ctl('stop', [UNITS.proxy], context.deadline);
    if (!await this.check(this.plan.from, false, context.deadline)) await this.ctl('stop', [UNITS.app], context.deadline);
    for (const unit of Object.values(UNITS)) if ((await this.properties(unit, context.deadline)).Job !== '0') throw Error('late unit job');
  }
  async check(release, proxy, deadline, legacy = false) {
    try {
      const root = path.join(this.p.root, 'releases', id(release));
      const verified = this.releases[release] ?? verifyRelease(root, this.plan.manifests[release]); this.releases[release] = verified;
      const app = await this.properties(UNITS.app, deadline), pid = Number(app.MainPID);
      const execution = legacy ? this.plan.legacy?.root : root;
      const executable = legacy ? this.plan.legacy?.node : root + '/runtime/bin/node';
      if (!execution || !executable || legacy && (pid !== this.plan.legacy.appPid || execution !== this.p.home + '/sandbox/toyproj_notify_me')) return false;
      if (app.ActiveState !== 'active' || !Number.isSafeInteger(pid) || pid < 1 || fs.realpathSync('/proc/' + pid + '/cwd') !== execution || fs.realpathSync('/proc/' + pid + '/exe') !== executable) return false;
      const args = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0'); if (fs.realpathSync(args[1]) !== execution + '/dist/server/main.js') return false;
      if (legacy && digest(fs.readFileSync(executable)) !== this.plan.legacy.nodeHash) return false;
      const env = Object.fromEntries(fs.readFileSync('/proc/' + pid + '/environ', 'utf8').split('\0').filter(x => x.includes('=')).map(x => { const n = x.indexOf('='); return [x.slice(0, n), x.slice(n + 1)]; }));
      if (env.NOTIFY_MODE !== 'target' || path.resolve(env.NOTIFY_DATABASE_PATH ?? '') !== this.p.database || env.NOTIFY_SYNTHETIC_AUTH || env.FIREBASE_AUTH_EMULATOR_HOST) return false;
      if (!env.DATABASE_URL?.startsWith('file:') || path.resolve(env.DATABASE_URL.slice(5).split('?')[0]) !== this.p.database || env.NOTIFY_DELETE_JOURNAL_PATH !== this.p.deleteJournal) return false;
      for (const [key, expected] of Object.entries(this.p.persistentReferences ?? {})) if (!/^NOTIFY_OPS_[A-Z_]+$/.test(key) || env[key] !== expected) return false;
      if (!ownsPort(pid, 3443)) return false;
      const get = async url => { const remaining = deadline - this.now(); if (remaining <= 0) throw Error('probe deadline'); return fetch(url, { redirect: 'error', signal: AbortSignal.timeout(Math.min(2_000, Math.ceil(remaining))) }); };
      if ((await get('http://127.0.0.1:3443/internal/health')).status !== 204) return false;
      for (const asset of verified.manifest.assets) {
        const expected = verified.manifest.files.find(x => x.path === asset).sha256;
        const route = asset === 'dist/web/index.html' ? '/' : '/' + asset.slice(9);
        const response = await get('http://127.0.0.1:3443' + route);
        if (response.status !== 200 || digest(Buffer.from(await response.arrayBuffer())) !== expected) return false;
        if (proxy) { const r = await get('http://127.0.0.1:3444' + route); if (r.status !== 200 || digest(Buffer.from(await r.arrayBuffer())) !== expected) return false; }
      }
      if (proxy) {
        const props = await this.properties(UNITS.proxy, deadline), pp = Number(props.MainPID);
        if (props.ActiveState !== 'active' || pp < 1 || !ownsPort(pp, 3444) || fs.realpathSync('/proc/' + pp + '/exe') !== (legacy ? this.plan.legacy.caddy : this.p.caddy)) return false;
        const argv = fs.readFileSync('/proc/' + pp + '/cmdline', 'utf8').split('\0'); const c = argv.indexOf('--config');
        if (c < 0 || argv.includes('--resume') || fs.realpathSync(argv[c + 1]) !== (legacy ? this.p.home + '/.config/notify-me/Caddyfile' : root + '/ops/Caddyfile')) return false;
        if (!legacy && argv[argv.indexOf('--adapter') + 1] !== 'caddyfile') return false;
        if (legacy && (pp !== this.plan.legacy.proxyPid || digest(fs.readFileSync(this.plan.legacy.caddy)) !== this.plan.legacy.caddyHash)) return false;
        if ((await get('http://127.0.0.1:3444/internal/health')).status !== 404) return false;
      }
      return true;
    } catch { return false; }
  }
  async waitHealthy(release, proxy, context) {
    while (this.now() < context.deadline) { if (await this.check(release, proxy, context.deadline)) return; await sleep(Math.min(1_000, context.remaining())); }
    throw Error('readiness deadline');
  }
  async waitMaintenance(release, context) {
    while (this.now() < context.deadline) {
      try {
        const props = await this.properties(UNITS.proxy, context.deadline), pid = Number(props.MainPID);
        const args = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0'), i = args.indexOf('--config');
        if (props.ActiveState === 'active' && ownsPort(pid, 3444) && fs.realpathSync('/proc/' + pid + '/exe') === this.p.caddy && i >= 0 && args[args.indexOf('--adapter') + 1] === 'caddyfile' && fs.realpathSync(args[i + 1]) === this.p.root + '/releases/' + release + '/ops/maintenance.Caddyfile') {
          const response = await fetch('http://127.0.0.1:3444/', { redirect: 'error', signal: AbortSignal.timeout(Math.min(2_000, Math.max(1, Math.ceil(context.remaining())))) });
          if (response.status === 503) return;
        }
      } catch {}
      await sleep(Math.min(250, context.remaining()));
    }
    throw Error('maintenance deadline');
  }
  async action(name, release, context) {
    if (context.remaining() <= 0) throw Error('action deadline');
    this.assertConfig();
    if (name === 'maintenance' || name === 'candidateApp' || name === 'candidateProxy') {
      if (name === 'maintenance') await this.ctl('reset-failed', Object.values(UNITS), context.deadline);
      const unit = name === 'candidateApp' ? UNITS.app : UNITS.proxy;
      this.writeOverride(unit, release, name === 'maintenance'); await this.ctl('daemon-reload', [], context.deadline); await this.assertWiring(unit, release, name === 'maintenance', context.deadline); await this.ctl('restart', [unit], context.deadline);
      if (name === 'maintenance') await this.waitMaintenance(release, context); return;
    }
    if (name === 'cancel') return this.cancel(context);
    if (name === 'restore') {
      if (await this.check(release, true, context.deadline)) return;
      const marker = path.join(this.dir, 'recovery-start.json');
      if (fs.existsSync(marker)) throw Error('recovery start uncertain; manual inspection required');
      this.writeOverride(UNITS.app, release); this.writeOverride(UNITS.proxy, release);
      await this.ctl('daemon-reload', [], context.deadline);
      for (const unit of Object.values(UNITS)) await this.assertWiring(unit, release, false, context.deadline);
      atomicJson(marker, { started: true });
      await this.ctl('reset-failed', Object.values(UNITS), context.deadline);
      if (!await this.check(release, false, context.deadline)) await this.ctl('start', [UNITS.app], context.deadline);
      await this.waitHealthy(release, false, context);
      await this.ctl('start', [UNITS.proxy], context.deadline); return;
    }
    if (name === 'verifyApp') return this.waitHealthy(release, false, context);
    if (name === 'verifyCandidate') return this.waitHealthy(release, true, context);
    if (name === 'verifyRecovery') {
      await this.waitHealthy(release, true, context);
      const current = await this.selected();
      if (current !== release) { if (current !== this.plan.to || !json(path.join(this.dir, 'journal.json')).candidateVerified) throw Error('selection drift'); await this.select(release); }
      return;
    }
    if (name === 'cleanup') {
      if (await this.selected() !== release) throw Error('selection drift during cleanup');
      for (const unit of Object.values(UNITS)) {
        const file = this.override(unit); if (!fs.existsSync(file)) continue;
        const evidence = json(path.join(this.dir, unit + '.override.json'));
        if (digest(fs.readFileSync(file)) !== evidence.hash) throw Error('cleanup configuration drift'); fs.unlinkSync(file);
      }
      await this.ctl('daemon-reload', [], context.deadline); return;
    }
    throw Error('unknown action');
  }
  async commit(release) {
    if (await this.selected() !== this.plan.from) throw Error('selection drift');
    await this.select(release);
  }
  async select(release) {
    const file = path.join(this.p.root, 'selected'), tmp = file + '.' + id(this.plan.job);
    fs.symlinkSync('releases/' + id(release), tmp); fs.renameSync(tmp, file);
    const fd = fs.openSync(this.p.root, 'r'); fs.fsyncSync(fd); fs.closeSync(fd);
  }
}
export function ownsPort(pid, port) {
  const sockets = new Set();
  for (const file of fs.readdirSync('/proc/' + pid + '/fd')) { try { const m = fs.readlinkSync('/proc/' + pid + '/fd/' + file).match(/^socket:\[(\d+)\]$/); if (m) sockets.add(m[1]); } catch {} }
  for (const file of ['tcp', 'tcp6']) for (const line of fs.readFileSync('/proc/' + pid + '/net/' + file, 'utf8').trim().split('\n').slice(1)) {
    const c = line.trim().split(/\s+/); if (parseInt(c[1].split(':')[1], 16) === port && c[3] === '0A' && sockets.has(c[9])) return true;
  }
  return false;
}
