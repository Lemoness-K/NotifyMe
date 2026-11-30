// Unprivileged rehearsal only. The installed production CLI never imports this module.
import * as fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { command, SystemdAdapter, UNITS, ownsPort, unloadedReset } from './systemd.mjs';
import { digest, id, verifyRelease } from './files.mjs';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export function rehearsalTarget(job) {
  id(job); if (process.getuid() === 0) throw Error('unprivileged rehearsal required');
  return Object.freeze({ job, root: path.join(workspace, '.local/ds030/rehearsals', job),
    uid: process.getuid(), home: os.homedir(), appPort: 43443, proxyPort: 43444,
    units: Object.freeze({ app: 'ds030-rehearsal-' + job + '-app.service', proxy: 'ds030-rehearsal-' + job + '-proxy.service' }) });
}
export class RehearsalAdapter extends SystemdAdapter {
  constructor(target, plan, dir, clock) {
    const canonical = rehearsalTarget(target.job);
    if (JSON.stringify(target) !== JSON.stringify(canonical) || !dir.startsWith(target.root + '/jobs/')) throw Error('rehearsal target forbidden');
    super({ ...target, caddy: target.root + '/tools/caddy' }, plan, dir, clock); this.target = canonical;
  }
  actual(unit) {
    const key = Object.keys(UNITS).find(k => UNITS[k] === unit);
    if (!key) throw Error('rehearsal unit forbidden'); return this.target.units[key];
  }
  fragment(unit) { return '/run/user/' + this.p.uid + '/systemd/user/' + this.actual(unit); }
  override(unit) { return this.fragment(unit) + '.d/90-ds030-transition.conf'; }
  async ensureUnused() {
    for (const unit of Object.values(UNITS)) if ((await this.ctl('show', [unit, '--property=LoadState'], this.now() + 5000)).trim() !== 'LoadState=not-found') throw Error('rehearsal unit collision');
  }
  async ctl(action, units, deadline) {
    if (!['show', 'list-jobs', 'cancel', 'stop', 'start', 'restart', 'reset-failed', 'daemon-reload'].includes(action)) throw Error('rehearsal action forbidden');
    let args;
    if (action === 'daemon-reload') { if (units.length) throw Error('rehearsal arguments forbidden'); args = []; }
    else if (action === 'list-jobs') { if (JSON.stringify(units) !== JSON.stringify(['--no-legend', '--no-pager'])) throw Error('rehearsal arguments forbidden'); args = units; }
    else if (action === 'cancel') {
      if (units.length !== 1 || !/^\d+$/.test(units[0])) throw Error('rehearsal job forbidden');
      const jobs = await this.ctl('list-jobs', ['--no-legend', '--no-pager'], deadline);
      if (!jobs.split('\n').some(l => { const c = l.trim().split(/\s+/); return c[0] === units[0] && Object.values(UNITS).includes(c[1]); })) throw Error('rehearsal job forbidden');
      args = units;
    } else {
      args = units.map(u => action === 'show' && ['--property=LoadState', '--property=MainPID,ActiveState,SubState,ExecStart,WorkingDirectory,Job,DropInPaths,FragmentPath'].includes(u) ? u : this.actual(u));
    }
    const run = (targets, policy = null) => command('/usr/bin/env', ['LANG=C.UTF-8', 'LC_ALL=C.UTF-8', 'XDG_RUNTIME_DIR=/run/user/' + this.p.uid, 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/' + this.p.uid + '/bus', '/usr/bin/systemctl', '--user', action, ...targets], deadline, this.now, policy);
    if (action === 'reset-failed') { for (const unit of args) await run([unit], unloadedReset(unit)); return ''; }
    let result = await run(args);
    if (action === 'list-jobs') for (const key of Object.keys(UNITS)) result = result.replaceAll(this.target.units[key], UNITS[key]);
    return result;
  }
  validateEnvironment(env) {
    for (const [k, v] of Object.entries(env)) {
      if (/^(FIREBASE_|GOOGLE_|NOTIFY_OPS_)/.test(k) || k === 'NOTIFY_MODE' && v !== 'local') throw Error('rehearsal environment forbidden');
      if (/^(DATABASE_URL|NOTIFY_DATABASE_PATH|NOTIFY_DELETE_JOURNAL_PATH|NOTIFY_TLS_KEY_FILE|NOTIFY_TLS_CERT_FILE)$/.test(k)) {
        const value = k === 'DATABASE_URL' ? v.replace(/^file:/, '') : v;
        if (!path.isAbsolute(value) || !path.resolve(value).startsWith(this.p.root + '/fixtures/')) throw Error('rehearsal persistent path forbidden');
      }
    }
  }
  assertConfig() {
    const allowed = [this.p.root + '/fixtures/environment', ...Object.values(UNITS).flatMap(u => [this.fragment(u), this.fragment(u) + '.d/80-ds030-release.conf'])];
    if (allowed.length !== Object.keys(this.plan.configHashes).length) throw Error('rehearsal configuration incomplete');
    for (const file of allowed) if (!/^[a-f0-9]{64}$/.test(this.plan.configHashes[file] ?? '') || digest(fs.readFileSync(file)) !== this.plan.configHashes[file]) throw Error('rehearsal configuration drift');
    const env = Object.fromEntries(fs.readFileSync(allowed[0], 'utf8').trim().split('\n').map(x => { const n = x.indexOf('='); return [x.slice(0, n), x.slice(n + 1)]; }));
    this.validateEnvironment(env);
    if (env.NOTIFY_SYNTHETIC_AUTH !== '1' || env.NOTIFY_MODE !== 'local') throw Error('synthetic opt-in required');
  }
  async preflight() {
    if (this.plan.approval?.scope !== 'rehearsal' || await this.selected() !== this.plan.from) throw Error('rehearsal plan mismatch');
    if (fs.realpathSync(this.p.root) !== this.p.root) throw Error('rehearsal root alias');
    this.assertConfig();
    for (const release of [this.plan.from, this.plan.to]) {
      const result = verifyRelease(this.p.root + '/releases/' + id(release), this.plan.manifests[release]);
      if (result.manifest.architecture !== process.arch) throw Error('rehearsal architecture mismatch'); this.releases[release] = result;
    }
    for (const unit of Object.values(UNITS)) if (fs.existsSync(this.override(unit))) throw Error('pending rehearsal override');
    if (!await this.check(this.plan.from, true, this.now() + 15_000)) throw Error('rehearsal baseline unhealthy');
  }
  async check(release, proxy, deadline) {
    try {
      const root = this.p.root + '/releases/' + id(release);
      const verified = this.releases[release] ?? verifyRelease(root, this.plan.manifests[release]); this.releases[release] = verified;
      const app = await this.properties(UNITS.app, deadline), pid = Number(app.MainPID);
      if (app.ActiveState !== 'active' || !ownsPort(pid, this.p.appPort) || fs.realpathSync('/proc/' + pid + '/exe') !== root + '/runtime/bin/node' || fs.realpathSync('/proc/' + pid + '/cwd') !== root) return false;
      const args = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0'); if (fs.realpathSync(args[1]) !== root + '/dist/server/main.js') return false;
      const env = Object.fromEntries(fs.readFileSync('/proc/' + pid + '/environ', 'utf8').split('\0').filter(x => x.includes('=')).map(x => { const n = x.indexOf('='); return [x.slice(0, n), x.slice(n + 1)]; }));
      this.validateEnvironment(env);
      if (env.NOTIFY_SYNTHETIC_AUTH !== '1' || env.NOTIFY_MODE !== 'local' || env.NOTIFY_PORT !== String(this.p.appPort)) return false;
      const get = async (port, route) => fetch('http://127.0.0.1:' + port + route, { redirect: 'error', signal: AbortSignal.timeout(Math.max(1, Math.min(1000, Math.ceil(deadline - this.now())))) });
      if ((await get(this.p.appPort, '/internal/health')).status !== 204) return false;
      for (const asset of verified.manifest.assets) {
        const route = asset === 'dist/web/index.html' ? '/' : '/' + asset.slice(9), expected = verified.manifest.files.find(x => x.path === asset).sha256;
        for (const port of proxy ? [this.p.appPort, this.p.proxyPort] : [this.p.appPort]) {
          const r = await get(port, route); if (r.status !== 200 || digest(Buffer.from(await r.arrayBuffer())) !== expected) return false;
        }
      }
      if (proxy) {
        const props = await this.properties(UNITS.proxy, deadline), pp = Number(props.MainPID);
        const argv = fs.readFileSync('/proc/' + pp + '/cmdline', 'utf8').split('\0'), n = argv.indexOf('--config');
        if (props.ActiveState !== 'active' || !ownsPort(pp, this.p.proxyPort) || fs.realpathSync('/proc/' + pp + '/exe') !== this.p.caddy || n < 0 || fs.realpathSync(argv[n + 1]) !== root + '/ops/Caddyfile' || argv.includes('--resume') || argv[argv.indexOf('--adapter') + 1] !== 'caddyfile') return false;
        if ((await get(this.p.proxyPort, '/internal/health')).status !== 404) return false;
      }
      return true;
    } catch { return false; }
  }
  async waitMaintenance(release, context) {
    while (this.now() < context.deadline) {
      try {
        const props = await this.properties(UNITS.proxy, context.deadline), pid = Number(props.MainPID);
        const argv = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0'), n = argv.indexOf('--config');
        if (props.ActiveState === 'active' && ownsPort(pid, this.p.proxyPort) && fs.realpathSync('/proc/' + pid + '/exe') === this.p.caddy && n >= 0 && argv[argv.indexOf('--adapter') + 1] === 'caddyfile' && fs.realpathSync(argv[n + 1]) === this.p.root + '/releases/' + release + '/ops/maintenance.Caddyfile') {
          const r = await fetch('http://127.0.0.1:' + this.p.proxyPort + '/', { signal: AbortSignal.timeout(Math.max(1, Math.min(1000, Math.ceil(context.remaining())))) });
          if (r.status === 503) return;
        }
      } catch {}
      await sleep(Math.min(250, context.remaining()));
    }
    throw Error('rehearsal maintenance deadline');
  }
}
