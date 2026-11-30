import * as fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atomicJson, digest, id, json, makeManifest, publishRelease, verifyRelease } from './lib/files.mjs';
import { command, loadProfile, SystemdAdapter, trusted, UNITS } from './lib/systemd.mjs';
import { transition } from './lib/transition.mjs';
import { importSealed } from './lib/import.mjs';

const script = fileURLToPath(import.meta.url);
const clock = { now: () => Number(fs.readFileSync('/proc/uptime', 'utf8').split(' ')[0]) * 1000, boot: () => fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim() };
async function automaticSettled(job) {
  const state = (await command('/usr/bin/systemctl', ['show', 'notify-me-release-' + id(job) + '.service', '--property=ActiveState', '--value'], clock.now() + 10_000, clock.now)).trim();
  if (!['inactive', 'failed'].includes(state)) throw Error('stop the automatic controller before manual recovery');
}
export function parse(args) {
  const [verb, ...rest] = args, options = {};
  if (!['seal', 'stage', 'plan', 'publish', 'begin', 'resume', 'recover', 'verify', 'status', 'cleanup', '_worker', '_locked', '_manual'].includes(verb) || rest.length % 2) throw Error('invalid command');
  const allowed = verb === 'seal' ? ['--source', '--metadata'] : ['--job', ...(verb === 'verify' ? ['--release'] : []), ...(verb === 'begin' ? ['--from', '--to'] : []), ...(verb === 'recover' ? ['--to'] : [])];
  for (let n = 0; n < rest.length; n += 2) { const key = rest[n]; if (!allowed.includes(key) || Object.hasOwn(options, key)) throw Error('invalid option'); options[key] = rest[n + 1]; }
  if (verb !== 'seal') id(options['--job']); return { verb, options };
}
function safeOutput(state) { return { job: state.job, from: state.from, to: state.to, generation: state.generation, phase: state.phase, result: state.result, elapsedMs: state.finished === undefined ? null : state.finished - state.t0, cleanupRequired: state.cleanupRequired ?? state.result === 'applied-cleanup-required' }; }
async function main(args) {
  const { verb, options } = parse(args);
  if (verb === 'seal') {
    if (process.getuid() === 0 || !options['--source'] || !options['--metadata']) throw Error('seal requires unprivileged explicit input');
    const manifest = makeManifest(fs.realpathSync(options['--source']), json(options['--metadata']));
    console.log(JSON.stringify({ release: manifest.id, files: manifest.files.length })); return;
  }
  // Running the repository copy (even with sudo) never grants service access.
  if (process.getuid() !== 0 || !/^\/opt\/notify-me-release\/control\/[A-Za-z0-9_-]+\/release-control\.mjs$/.test(script) || process.execArgv.length) throw Error('installed administrator tool required');
  trusted(script); const p = loadProfile();
  if (path.dirname(script) !== p.root + '/control/' + p.controlId || fs.realpathSync(process.execPath) !== p.node) throw Error('control version mismatch');
  const job = options['--job'], dir = p.state + '/jobs/' + job; trusted(dir);
  const planFile = path.join(dir, 'plan.json'); trusted(planFile); const plan = json(planFile);
  if (plan.job !== job || !Number.isSafeInteger(plan.generation) || plan.generation < 1) throw Error('invalid job plan');
  id(plan.from); id(plan.to);
  if (options['--from'] && options['--from'] !== plan.from || options['--to'] && options['--to'] !== plan[verb === 'recover' ? 'from' : 'to']) throw Error('plan mismatch');
  const planDigest = digest(fs.readFileSync(planFile)), launch = path.join(dir, 'launch.json');
  if (fs.existsSync(launch) && json(launch).planDigest !== planDigest) throw Error('job plan changed');
  const store = { read: () => fs.existsSync(path.join(dir, 'journal.json')) ? json(path.join(dir, 'journal.json')) : null, save: state => atomicJson(path.join(dir, 'journal.json'), state) };
  const adapter = new SystemdAdapter(p, plan, dir, clock);
  const launchUnit = async internal => {
    if (!fs.existsSync(launch)) atomicJson(launch, { planDigest });
    const unit = 'notify-me-release-' + job + (internal === '_manual' ? '-manual' : '');
    await command('/usr/bin/systemd-run', ['--unit=' + unit, '--collect', '--property=Type=exec', '--property=Restart=on-failure', '--property=RestartSec=1s', '--property=StartLimitIntervalSec=300s', '--property=StartLimitBurst=2', '--property=UMask=0077', '--property=NoNewPrivileges=yes', '--property=UnsetEnvironment=NODE_OPTIONS NODE_PATH', p.node, script, internal, '--job', job], clock.now() + 10_000, clock.now);
    console.log(JSON.stringify({ job, result: 'started', unit }));
  };
  if (verb === 'plan') {
    for (const release of [plan.from, plan.to]) verifyRelease(p.root + '/releases/' + release, plan.manifests[release]);
    adapter.assertConfig(); console.log(JSON.stringify({ job, from: plan.from, to: plan.to, approval: Boolean(plan.approval?.id), generation: plan.generation })); return;
  }
  if (verb === 'stage') {
    if (!plan.approval?.id || plan.approval.scope !== 'service-transition') throw Error('approval missing');
    const source = plan.importSource, prefix = p.home + '/sandbox/toyproj_notify_me/.local/ds030/';
    if (typeof source !== 'string' || !source.startsWith(prefix) || !/^[A-Za-z0-9_-]+\/bundle$/.test(source.slice(prefix.length))) throw Error('approved source path required');
    const staging = p.root + '/staging/' + job; trusted(staging);
    importSealed(source, staging + '/payload', plan.manifests[plan.to]);
    console.log(JSON.stringify({ job, release: plan.to, result: 'staged' })); return;
  }
  if (verb === 'publish') {
    if (!plan.approval?.id || plan.approval.scope !== 'service-transition') throw Error('approval missing');
    trusted(p.root + '/releases');
    const staging = p.root + '/staging/' + job + '/payload'; trusted(staging);
    const verified = verifyRelease(staging, plan.manifests[plan.to]);
    for (const entry of verified.manifest.files) { const file = path.join(staging, entry.path), st = fs.lstatSync(file); trusted(path.dirname(file)); if (st.uid !== 0 || fs.statSync(file).mode & 0o022) throw Error('trusted staging required'); }
    const result = publishRelease(staging, p.root + '/releases', plan.to); console.log(JSON.stringify({ release: plan.to, result: 'published', manifest: verifyRelease(result).digest })); return;
  }
  if (verb === 'status') { const state = store.read(); console.log(JSON.stringify(state ? { ...safeOutput(state), selected: await adapter.selected() } : { job, result: 'not-run', selected: await adapter.selected() })); return; }
  if (verb === 'verify') {
    const release = options['--release']; if (![plan.from, plan.to].includes(release)) throw Error('release forbidden');
    adapter.assertConfig(); if (!await adapter.check(release, true, clock.now() + 30_000)) throw Error('composite verification failed'); console.log(JSON.stringify({ job, release, result: 'verified' })); return;
  }
  if (verb === 'begin' || verb === 'resume') {
    if (!plan.approval?.id || plan.approval.scope !== 'service-transition') throw Error('approval missing');
    const state = store.read(); if (verb === 'begin' && state || verb === 'resume' && (!state || state.result !== 'running')) throw Error('job state mismatch');
    atomicJson(path.join(dir, 'request.json'), { action: 'transition' }); await launchUnit('_worker'); return;
  }
  if (verb === 'recover') {
    const approvalFile = path.join(dir, 'manual-approval.json'); trusted(approvalFile); const approval = json(approvalFile);
    if (!approval.id || approval.scope !== 'manual-recovery' || approval.release !== plan.from) throw Error('manual approval required');
    await automaticSettled(job);
    atomicJson(path.join(dir, 'request.json'), { action: 'recover' }); await launchUnit('_manual'); return;
  }
  if (verb === '_worker' || verb === '_manual' || verb === 'cleanup') {
    // flock remains the parent of the worker; disconnect and worker death release safely.
    if (verb === 'cleanup') {
      const state = store.read(); if (!state || !['applied', 'applied-cleanup-required', 'rolled-back'].includes(state.result)) throw Error('cleanup state mismatch');
      atomicJson(path.join(dir, 'request.json'), { action: 'cleanup' });
    }
    const lock = p.state + '/locks/notify-me.lock'; fs.mkdirSync(path.dirname(lock), { recursive: true, mode: 0o700 });
    const result = await command('/usr/bin/flock', ['-n', lock, p.node, script, '_locked', '--job', job], clock.now() + 330_000, clock.now);
    if (result.trim()) console.log(result.trim()); return;
  }
  if (verb === '_locked') {
    if (fs.realpathSync('/proc/' + process.ppid + '/exe') !== '/usr/bin/flock' || !fs.readFileSync('/proc/' + process.ppid + '/cmdline', 'utf8').split('\0').includes(p.state + '/locks/notify-me.lock')) throw Error('target lock parent required');
    const request = fs.existsSync(path.join(dir, 'request.json')) ? json(path.join(dir, 'request.json')) : { action: 'transition' };
    const activeFile = p.state + '/active.json', active = fs.existsSync(activeFile) ? json(activeFile) : null;
    if (active?.pending && active.job !== job || active?.job !== job && plan.generation !== (active?.generation ?? 0) + 1) throw Error('active job or generation mismatch');
    if (!fs.existsSync(launch) || json(launch).planDigest !== planDigest) throw Error('launch authorization missing');
    if (request.action === 'cleanup') {
      const state = store.read(); if (!state || !['applied', 'applied-cleanup-required', 'rolled-back'].includes(state.result)) throw Error('cleanup state mismatch');
      const deadline = clock.now() + 30_000;
      if (!await adapter.check(await adapter.selected(), true, deadline)) throw Error('cleanup requires healthy selection');
      await adapter.action('cleanup', await adapter.selected(), { deadline, remaining: () => Math.max(0, deadline - clock.now()) }); console.log(JSON.stringify({ job, result: 'cleaned' })); return;
    }
    if (request.action === 'recover') {
      const approvalFile = path.join(dir, 'manual-approval.json'); trusted(approvalFile); const approval = json(approvalFile);
      if (!approval.id || approval.scope !== 'manual-recovery' || approval.release !== plan.from) throw Error('manual approval required');
      await automaticSettled(job); const current = store.read();
      const manual = path.join(dir, 'manual-' + id(approval.id)); if (fs.existsSync(manual)) throw Error('manual recovery already attempted'); fs.mkdirSync(manual, { mode: 0o700 });
      for (const unit of Object.values(UNITS)) { const file = path.join(dir, unit + '.override.json'); if (fs.existsSync(file)) fs.copyFileSync(file, path.join(manual, unit + '.override.json')); }
      atomicJson(path.join(manual, 'journal.json'), { candidateVerified: current?.candidateVerified ?? false });
      const manualAdapter = new SystemdAdapter(p, plan, manual, clock), deadline = clock.now() + 300_000, context = { deadline, remaining: () => Math.max(0, deadline - clock.now()) };
      let result = 'manual-required';
      try { await manualAdapter.action('cancel', plan.to, context); await manualAdapter.action('restore', plan.from, context); await manualAdapter.action('verifyRecovery', plan.from, context); result = 'manual-recovered'; await manualAdapter.action('cleanup', plan.from, context); }
      finally { atomicJson(path.join(manual, 'result.json'), { job, result, approval: approval.id }); atomicJson(activeFile, { job, generation: plan.generation, pending: result !== 'manual-recovered', result }); }
      console.log(JSON.stringify({ job, result, scope: 'manual-recovery' })); return;
    }
    if (request.action !== 'transition') throw Error('request forbidden');
    atomicJson(activeFile, { job, generation: plan.generation, pending: true });
    try {
      const state = store.read(); const result = await transition({ plan, store, adapter, clock, resume: Boolean(state && state.result === 'running') });
      atomicJson(activeFile, { job, generation: plan.generation, pending: result.result === 'manual-required', result: result.result }); console.log(JSON.stringify(safeOutput(result)));
    } catch (error) { atomicJson(activeFile, { job, generation: plan.generation, pending: Boolean(store.read()), result: 'rejected' }); throw error; }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error('DS-030: ' + (/^[a-zA-Z0-9 :_-]{1,160}$/.test(error.message) ? error.message : 'invalid input or operation')); process.exitCode = 1; });
}
