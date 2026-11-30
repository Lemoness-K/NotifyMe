---
layout: review
title: "DS-030 구현·테스트 검토 사본"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/deployment-pipeline/implementation-review.md"
permalink: "/reviews/261127-release-build-isolation/deployment-pipeline/20261130-054733760071/05-implementation-review/"
---

# DS-030 구현·테스트 검토 사본

## Sources

- [배포 구성과 검증 결과](cd-config.md), [전환 전략](deployment-strategy.md), [복구 안내](rollback-runbook.md).
- 아래 원문은 이번 단계가 소유한 파일만 수록한다. 파일별 SHA-256은 검토 시점 실제 바이트를 식별하며 운영 적용·기동 성공을 뜻하지 않는다. 환경·DB·다른 세션 변경은 수록하지 않는다.

## 파일 목록과 원문

### deploy/ds030/release-control.mjs

SHA-256: 448f031b47fb8b0e82a3b29407b73fe05776f886a86700e3fcf7350c634d1968

````javascript
import * as fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atomicJson, digest, id, json, makeManifest, publishRelease, verifyRelease } from './lib/files.mjs';
import { command, loadProfile, SystemdAdapter, trusted, UNITS } from './lib/systemd.mjs';
import { transition } from './lib/transition.mjs';

const script = fileURLToPath(import.meta.url);
const clock = { now: () => Number(fs.readFileSync('/proc/uptime', 'utf8').split(' ')[0]) * 1000, boot: () => fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim() };
async function automaticSettled(job) {
  const state = (await command('/usr/bin/systemctl', ['show', 'notify-me-release-' + id(job) + '.service', '--property=ActiveState', '--value'], clock.now() + 10_000, clock.now)).trim();
  if (!['inactive', 'failed'].includes(state)) throw Error('stop the automatic controller before manual recovery');
}
export function parse(args) {
  const [verb, ...rest] = args, options = {};
  if (!['seal', 'plan', 'publish', 'begin', 'resume', 'recover', 'verify', 'status', 'cleanup', '_worker', '_locked', '_manual'].includes(verb) || rest.length % 2) throw Error('invalid command');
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
  if (verb === 'publish') {
    if (!plan.approval?.id || plan.approval.scope !== 'service-transition') throw Error('approval missing');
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
````

### deploy/ds030/lib/files.mjs

SHA-256: d583c90a66b80e9738a70b08dbc7f784e2dfb59c0804f9d290a92bef4b088fc6

````javascript
import * as fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const digest = data => createHash('sha256').update(data).digest('hex');
export function id(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(value)) throw Error('invalid id');
  return value;
}
export function relative(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || /[\x00-\x1f\x7f]/.test(value) || path.isAbsolute(value) || value.split('/').some(x => !x || x === '.' || x === '..')) throw Error('invalid path');
  return value;
}
export function inside(root, file) {
  const r = fs.realpathSync(root), f = fs.realpathSync(file);
  if (f !== r && !f.startsWith(r + path.sep)) throw Error('path escape');
  return f;
}
function canonicalFuture(p) {
  p = path.resolve(p); if (fs.existsSync(p)) return fs.realpathSync(p);
  return path.join(canonicalFuture(path.dirname(p)), path.basename(p));
}
export function separate(a, b) {
  a = canonicalFuture(a); b = canonicalFuture(b);
  if (a === b || a.startsWith(b + path.sep) || b.startsWith(a + path.sep)) throw Error('path overlap');
}
export function atomicJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.tmp-' + randomUUID(); let fd;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600); fs.writeFileSync(fd, JSON.stringify(data, null, 2) + '\n'); fs.fsyncSync(fd); fs.closeSync(fd); fd = undefined;
    fs.renameSync(tmp, file); const parent = fs.openSync(path.dirname(file), 'r'); try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }
  } finally { if (fd !== undefined) fs.closeSync(fd); if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}
export function json(file) {
  const st = fs.lstatSync(file);
  if (!st.isFile() || st.size > 4 * 1024 * 1024) throw Error('invalid JSON file');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function allowed(name) {
  if (!/^(dist\/|node_modules\/|runtime\/|ops\/|package(?:-lock)?\.json$)/.test(name)) throw Error('forbidden bundle path');
  if (/(^|\/)(\.env[^/]*|runtime\.env|operations\.env|state|backups|archives|\.git)(\/|$)|\.(sqlite(?:-wal|-shm)?|db|pem|key)$/i.test(name)) throw Error('forbidden sensitive file');
}
function inventory(root, checkAllowed = true) {
  const list = [];
  function walk(dir, prefix = '') {
    for (const name of fs.readdirSync(dir).sort()) {
      const rel = prefix + name; if (rel === 'manifest.json') continue;
      relative(rel); if (checkAllowed) allowed(rel + (fs.lstatSync(path.join(dir, name)).isDirectory() ? '/' : ''));
      const file = path.join(root, rel), st = fs.lstatSync(file);
      if (st.isSymbolicLink()) { inside(root, file); list.push({ path: rel, link: fs.readlinkSync(file) }); }
      else if (st.isDirectory()) walk(file, rel + '/');
      else if (st.isFile()) {
        if (st.nlink !== 1) throw Error('hardlink forbidden');
        const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
        try { const before = fs.fstatSync(fd); const data = fs.readFileSync(fd); const after = fs.fstatSync(fd); if (before.ino !== st.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw Error('unstable input'); list.push({ path: rel, sha256: digest(data), executable: Boolean(st.mode & 0o111) }); }
        finally { fs.closeSync(fd); }
      } else throw Error('special file forbidden');
    }
  }
  walk(root); return list.sort((a, b) => a.path.localeCompare(b.path));
}
const required = ['dist/server/main.js', 'dist/web/index.html', 'runtime/bin/node', 'package.json', 'ops/Caddyfile', 'ops/maintenance.Caddyfile'];
function requireFiles(files) { for (const p of required) if (!files.some(x => x.path === p && x.sha256)) throw Error('required release file missing'); if (!files.some(x => x.path.startsWith('node_modules/') && x.sha256)) throw Error('required dependencies missing'); }
export function makeManifest(root, metadata) {
  const files = inventory(root); requireFiles(files); id(metadata.id);
  if (typeof metadata.revision !== 'string' || !metadata.revision || !['arm64', 'x64'].includes(metadata.architecture) || !/^[a-f0-9]{64}$/.test(metadata.inputDigest ?? '')) throw Error('input provenance required');
  const html = fs.readFileSync(path.join(root, 'dist/web/index.html'), 'utf8');
  const assets = ['dist/web/index.html'];
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)) {
    const rel = 'dist/web/' + match[1].replace(/^\//, ''); relative(rel); if (!files.some(x => x.path === rel && x.sha256)) throw Error('asset missing'); assets.push(rel);
  }
  const manifest = { format: 1, id: metadata.id, revision: metadata.revision, architecture: metadata.architecture, files, assets: [...new Set(assets)], inputDigest: metadata.inputDigest };
  atomicJson(path.join(root, 'manifest.json'), manifest); return manifest;
}
export function verifyRelease(root, expectedDigest) {
  const file = path.join(root, 'manifest.json'), manifest = json(file), actualDigest = digest(fs.readFileSync(file));
  if (expectedDigest && actualDigest !== expectedDigest) throw Error('manifest digest mismatch');
  if (manifest.format !== 1 || !Array.isArray(manifest.files)) throw Error('incomplete manifest'); id(manifest.id);
  if (!manifest.revision || !['arm64', 'x64'].includes(manifest.architecture) || !/^[a-f0-9]{64}$/.test(manifest.inputDigest ?? '')) throw Error('input provenance required');
  const actual = inventory(root); requireFiles(actual);
  if (actual.length !== manifest.files.length || actual.some((x, i) => x.path !== manifest.files[i]?.path)) throw Error('inventory mismatch');
  if (JSON.stringify(actual) !== JSON.stringify(manifest.files)) throw Error('file hash or link mismatch');
  if (!Array.isArray(manifest.assets) || !manifest.assets.includes('dist/web/index.html') || manifest.assets.some(a => !actual.some(f => f.path === a && f.sha256))) throw Error('invalid assets');
  return { manifest, digest: actualDigest, root: fs.realpathSync(root) };
}
export function publishRelease(source, store, release) {
  id(release); separate(source, store); const verified = verifyRelease(source);
  if (verified.manifest.id !== release) throw Error('release id mismatch'); fs.mkdirSync(store, { recursive: true, mode: 0o755 });
  const dest = path.join(store, release); if (fs.existsSync(dest)) throw Error('release exists');
  const tmp = path.join(store, '.stage-' + randomUUID()); fs.mkdirSync(tmp, { mode: 0o700 });
  try {
    for (const item of verified.manifest.files) {
      const file = path.join(tmp, item.path); fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o755 });
      if (item.link !== undefined) fs.symlinkSync(item.link, file);
      else { fs.copyFileSync(path.join(source, item.path), file, fs.constants.COPYFILE_EXCL); fs.chmodSync(file, item.executable ? 0o755 : 0o644); const fd = fs.openSync(file, 'r'); fs.fsyncSync(fd); fs.closeSync(fd); }
    }
    fs.copyFileSync(path.join(source, 'manifest.json'), path.join(tmp, 'manifest.json')); fs.chmodSync(path.join(tmp, 'manifest.json'), 0o644);
    verifyRelease(tmp, verified.digest); fs.chmodSync(tmp, 0o755);
    if (fs.existsSync(dest)) throw Error('release exists'); fs.renameSync(tmp, dest);
    const fd = fs.openSync(store, 'r'); fs.fsyncSync(fd); fs.closeSync(fd); return dest;
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true }); }
}
export function copyInput(source, output, input, protectedPaths) {
  const nested = path.relative(fs.realpathSync(source), canonicalFuture(output));
  if (!/^\.local\/ds030\/[A-Za-z0-9_-]+\/source$/.test(nested)) separate(source, output);
  for (const p of protectedPaths) { try { separate(output, p); } catch { throw Error('protected output'); } }
  if (fs.existsSync(output)) throw Error('output exists');
  if (!input.revision || !Array.isArray(input.files) || !input.files.length) throw Error('explicit input required');
  const checked = [], names = new Set();
  for (const row of input.files) {
    relative(row.path); if (names.has(row.path) || /(^|\/)(\.env[^/]*|node_modules|dist|\.git|\.local)(\/|$)|\.(sqlite|db|pem|key)$/.test(row.path)) throw Error('forbidden input path'); names.add(row.path);
    const file = path.join(source, row.path); inside(source, file); const st = fs.lstatSync(file);
    if (!st.isFile() || st.nlink !== 1) throw Error('input must be independent regular file');
    const bytes = fs.readFileSync(file); if (digest(bytes) !== row.sha256) throw Error('input hash mismatch'); checked.push([row.path, bytes]);
  }
  fs.mkdirSync(output, { recursive: false, mode: 0o700 });
  for (const [rel, bytes] of checked) { const dest = path.join(output, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, bytes, { flag: 'wx' }); }
}
````

### deploy/ds030/lib/transition.mjs

SHA-256: d6cd94036f489dd9db4317f32f29ce69d8c8306c86fe6e7863a87b78fcb17d62

````javascript
// The adapter owns bounded OS operations; this state machine never touches business data.
export async function transition({ plan, store, adapter, clock, resume = false }) {
  let state = store.read();
  const terminal = ['applied', 'applied-cleanup-required', 'rolled-back', 'manual-required'];
  const save = patch => { state = { ...state, ...patch }; store.save(state); };
  if (state) {
    if (state.job !== plan.job || state.from !== plan.from || state.to !== plan.to || state.generation !== plan.generation) throw Error('job or generation mismatch');
    if (state.boot !== clock.boot()) throw Error('boot changed: inspect committed selection');
    if (terminal.includes(state.result)) return state;
    if (!resume || state.resumes >= 1) throw Error('resume limit');
    save({ resumes: state.resumes + 1 });
  } else {
    if (resume) throw Error('no job to resume');
    await adapter.preflight(plan);
    state = { ...plan, boot: clock.boot(), t0: clock.now(), result: 'running', phase: 'candidate', candidateAttempts: 1, recoveryAttempts: 0, resumes: 0, commandMs: 0, probeMs: 0 };
    store.save(state);
  }
  async function act(name, release, budget, probe = false) {
    const start = clock.now(), key = probe ? 'probeMs' : 'commandMs';
    const cap = probe ? (state.phase === 'candidate' ? 60_000 : 120_000) : (state.phase === 'candidate' ? 30_000 : 60_000);
    const phaseEnd = state.phase === 'candidate' ? state.t0 + 90_000 : state.recoveryEnd;
    const deadline = Math.min(state.t0 + 270_000, phaseEnd, start + Math.min(budget, cap - state[key]));
    if (start >= deadline) throw Error('deadline');
    save({ operation: name, operationStarted: true });
    try { await adapter.action(name, release, { deadline, remaining: () => Math.max(0, deadline - clock.now()) }); }
    finally { save({ [key]: state[key] + Math.max(0, clock.now() - start) }); }
    if (clock.now() > deadline) throw Error('deadline');
    save({ operationStarted: false });
  }
  async function recovery() {
    if (!state.recoveryAttempts) save({ phase: 'recovery', recoveryAttempts: 1, recoveryEnd: Math.min(clock.now() + 180_000, state.t0 + 270_000), commandMs: 0, probeMs: 0 });
    try {
      // Cancellation must settle the old jobs before any A configuration/start.
      await act('cancel', plan.to, 60_000);
      await act('restore', plan.from, 60_000);
      await act('verifyRecovery', plan.from, 120_000, true);
      save({ result: 'rolled-back', cleanupRequired: true, finished: clock.now() });
    } catch { save({ result: 'manual-required', error: 'recovery-or-deadline-failed', finished: clock.now() }); }
  }
  if (resume) {
    if (state.candidateVerified && await adapter.selected() === plan.to) {
      try {
        const deadline = state.t0 + 300_000;
        if (clock.now() > deadline) throw Error('deadline');
        await adapter.action('verifyCandidate', plan.to, { deadline, remaining: () => Math.max(0, deadline - clock.now()) });
        if (clock.now() > deadline) throw Error('deadline');
        save({ result: 'applied', cleanupRequired: true, finished: clock.now() });
        try { await adapter.action('cleanup', plan.to, { deadline, remaining: () => Math.max(0, deadline - clock.now()) }); save({ cleanupRequired: false }); }
        catch { save({ result: 'applied-cleanup-required' }); }
      } catch { save({ result: 'manual-required', error: 'committed-state-unverified', finished: clock.now() }); }
    }
    else await recovery();
    return state;
  }
  try {
    await act('maintenance', plan.to, 8_000);
    await act('candidateApp', plan.to, 8_000);
    await act('verifyApp', plan.to, 60_000, true);
    await act('candidateProxy', plan.to, 8_000);
    await act('verifyCandidate', plan.to, 60_000, true);
    save({ candidateVerified: true });
    if (clock.now() > state.t0 + 90_000) throw Error('deadline');
    await adapter.commit(plan.to);
    if (clock.now() > state.t0 + 300_000) throw Error('deadline');
    save({ result: 'applied', cleanupRequired: true, finished: clock.now() });
  } catch { await recovery(); }
  if (state.result === 'applied' || state.result === 'rolled-back') {
    try { await adapter.action('cleanup', state.result === 'applied' ? plan.to : plan.from, { deadline: state.t0 + 300_000, remaining: () => Math.max(0, state.t0 + 300_000 - clock.now()) }); save({ cleanupRequired: false }); }
    catch { if (state.result === 'applied') save({ result: 'applied-cleanup-required' }); else save({ cleanupRequired: true }); }
  }
  return state;
}
````

### deploy/ds030/lib/systemd.mjs

SHA-256: 4fdeaa72eec45844419b8bccb9c27f333218bcb3a6f7f8f8d6a8689850fcd062

````javascript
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
export function command(file, args, deadline, now = () => performance.now()) {
  const remaining = Math.floor(deadline - now());
  if (remaining <= 0) return Promise.reject(Error('command deadline'));
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin', LANG: 'C.UTF-8' } });
    let out = '', bytes = 0, timedOut = false;
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} };
    const timer = setTimeout(() => { timedOut = true; kill(); }, remaining);
    const collect = b => { bytes += b.length; if (bytes > 2_000_000) kill(); else out += b.toString(); };
    child.stdout.on('data', collect); child.stderr.on('data', () => {});
    child.on('error', () => { clearTimeout(timer); reject(Error('command spawn failed')); });
    child.on('close', code => { clearTimeout(timer); if (timedOut || code !== 0 || bytes > 2_000_000) reject(Error(timedOut ? 'command deadline' : 'command failed')); else resolve(out); });
  });
}
export class SystemdAdapter {
  constructor(profile, plan, jobDir, clock) { this.p = profile; this.plan = plan; this.dir = jobDir; this.clock = clock; this.releases = {}; }
  now = () => this.clock.now();
  async ctl(action, units, deadline) {
    if (!['show', 'list-jobs', 'cancel', 'stop', 'start', 'restart', 'reset-failed', 'daemon-reload'].includes(action)) throw Error('systemctl action forbidden');
    if (!['show', 'list-jobs', 'cancel', 'daemon-reload'].includes(action) && units.some(u => !Object.values(UNITS).includes(u))) throw Error('unit forbidden');
    return command('/usr/sbin/runuser', ['-u', this.p.user, '--', '/usr/bin/env', 'XDG_RUNTIME_DIR=/run/user/' + this.p.uid, 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/' + this.p.uid + '/bus', '/usr/bin/systemctl', '--user', action, ...units], deadline, this.now);
  }
  async properties(unit, deadline) {
    const raw = await this.ctl('show', [unit, '--property=MainPID,ActiveState,SubState,ExecStart,WorkingDirectory,Job,DropInPaths,FragmentPath'], deadline);
    return Object.fromEntries(raw.trim().split('\n').map(x => { const at = x.indexOf('='); return [x.slice(0, at), x.slice(at + 1)]; }));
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
      const expected = unit === UNITS.app ? ['[Service]', 'WorkingDirectory=' + base, 'ExecStart=', 'ExecStart=' + base + '/runtime/bin/node ' + base + '/dist/server/main.js'] : ['[Service]', 'ExecStart=', 'ExecStart=' + this.p.caddy + ' run --config ' + base + '/ops/Caddyfile'];
      if (JSON.stringify(lines) !== JSON.stringify(expected)) throw Error('persistent selection wiring mismatch');
    }
  }
  async assertWiring(unit, release, maintenance, deadline) {
    const props = await this.properties(unit, deadline), root = path.join(this.p.root, 'releases', release);
    const bin = unit === UNITS.app ? root + '/runtime/bin/node' : this.p.caddy;
    const arg = unit === UNITS.app ? root + '/dist/server/main.js' : '--config ' + root + '/ops/' + (maintenance ? 'maintenance.Caddyfile' : 'Caddyfile');
    if (!props.ExecStart?.includes('path=' + bin + ' ;') || !props.ExecStart.includes(arg) || props.ExecStart.includes('--resume') || unit === UNITS.app && props.WorkingDirectory !== root) throw Error('runtime override not effective');
    for (const file of (props.DropInPaths ?? '').split(' ').filter(Boolean)) if (file !== this.override(unit) && !this.plan.configHashes[file]) throw Error('untracked loaded configuration');
  }
  override(unit) { return '/run/user/' + this.p.uid + '/systemd/user/' + unit + '.d/90-ds030-transition.conf'; }
  writeOverride(unit, release, maintenance = false) {
    const root = path.join(this.p.root, 'releases', id(release));
    const start = unit === UNITS.app ? root + '/runtime/bin/node ' + root + '/dist/server/main.js' : this.p.caddy + ' run --config ' + root + '/ops/' + (maintenance ? 'maintenance.Caddyfile' : 'Caddyfile');
    const text = '[Unit]\nStartLimitIntervalSec=300s\nStartLimitBurst=2\n[Service]\n' + (unit === UNITS.app ? 'WorkingDirectory=' + root + '\n' : '') + 'ExecStart=\nExecStart=' + start + '\nTimeoutStartSec=4s\nTimeoutStopSec=4s\nSendSIGKILL=yes\nKillMode=control-group\nRestartSec=1s\n';
    const file = this.override(unit), evidence = path.join(this.dir, unit + '.override.json');
    const previous = fs.existsSync(evidence) ? json(evidence).hash : null;
    if (fs.existsSync(file) && digest(fs.readFileSync(file)) !== previous) throw Error('runtime configuration drift');
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const tmp = file + '.' + randomUUID() + '.tmp'; fs.writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 }); fs.renameSync(tmp, file); atomicJson(evidence, { hash: digest(text) });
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
        if (props.ActiveState === 'active' && ownsPort(pid, 3444) && fs.realpathSync('/proc/' + pid + '/exe') === this.p.caddy && i >= 0 && fs.realpathSync(args[i + 1]) === this.p.root + '/releases/' + release + '/ops/maintenance.Caddyfile') {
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
function ownsPort(pid, port) {
  const sockets = new Set();
  for (const file of fs.readdirSync('/proc/' + pid + '/fd')) { try { const m = fs.readlinkSync('/proc/' + pid + '/fd/' + file).match(/^socket:\[(\d+)\]$/); if (m) sockets.add(m[1]); } catch {} }
  for (const file of ['tcp', 'tcp6']) for (const line of fs.readFileSync('/proc/' + pid + '/net/' + file, 'utf8').trim().split('\n').slice(1)) {
    const c = line.trim().split(/\s+/); if (parseInt(c[1].split(':')[1], 16) === port && c[3] === '0A' && sockets.has(c[9])) return true;
  }
  return false;
}
````

### scripts/ds030-verify-isolated.mjs

SHA-256: bed12a7234f9560f39ee13c23ecbb38b456512973a3c863ae542a3b869c72951

````javascript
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
````

### tests/ds030/release-tools.test.mjs

SHA-256: 6f3de9174b5b8b8ed893418a101fe3ab691a97b70fcab34b3b72425c0dcb0b74

````javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { makeManifest, verifyRelease, publishRelease, copyInput, atomicJson, json } from '../../deploy/ds030/lib/files.mjs';
import { transition } from '../../deploy/ds030/lib/transition.mjs';

function fixture(t) {
  const parent = path.resolve('.local/ds030/tests');
  fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(path.join(parent, 'release-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function put(root, name, value = 'synthetic') {
  const p = path.join(root, name);
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, value);
}
const hash = value => createHash('sha256').update(value).digest('hex');
function bundle(root) {
  for (const p of ['dist/server/main.js', 'dist/web/index.html', 'runtime/bin/node', 'package.json', 'node_modules/module/index.js', 'ops/Caddyfile', 'ops/maintenance.Caddyfile']) put(root, p);
  return makeManifest(root, { id: 'release-a', revision: 'synthetic-revision', architecture: process.arch, inputDigest: hash('synthetic-input') });
}

test('complete release verifies; tamper, extra files, missing files and wrong digest fail', t => {
  const root = fixture(t); bundle(root);
  assert.equal(verifyRelease(root).manifest.id, 'release-a');
  assert.throws(() => verifyRelease(root, '0'.repeat(64)), /digest/);
  put(root, 'dist/server/main.js', 'changed'); assert.throws(() => verifyRelease(root), /hash/);
  put(root, 'dist/server/main.js'); put(root, 'dist/web/extra.js'); assert.throws(() => verifyRelease(root), /inventory/);
  fs.unlinkSync(path.join(root, 'dist/web/extra.js')); fs.unlinkSync(path.join(root, 'dist/web/index.html'));
  assert.throws(() => verifyRelease(root), /inventory|required/);
});
test('incomplete, sensitive, outside links and hardlinks cannot be packaged', t => {
  const root = fixture(t); assert.throws(() => makeManifest(root, { id: 'a' }), /required/);
  bundle(root); put(root, '.env', 'synthetic-secret'); assert.throws(() => makeManifest(root, { id: 'a' }), /forbidden/);
  fs.unlinkSync(path.join(root, '.env')); fs.symlinkSync('/etc/hosts', path.join(root, 'dist/web/escape'));
  assert.throws(() => makeManifest(root, { id: 'a' }), /escape/);
  fs.unlinkSync(path.join(root, 'dist/web/escape')); fs.linkSync(path.join(root, 'dist/server/main.js'), path.join(root, 'dist/server/alias.js'));
  assert.throws(() => makeManifest(root, { id: 'a' }), /hardlink/);
});
test('internal package links remain inside release; published ID cannot be replaced', t => {
  const dir = fixture(t), source = path.join(dir, 'source'), store = path.join(dir, 'releases');
  fs.mkdirSync(source); bundle(source);
  fs.symlinkSync('../server/main.js', path.join(source, 'dist/web/internal'));
  makeManifest(source, { id: 'release-a', revision: 'synthetic', architecture: process.arch, inputDigest: hash('synthetic-input') });
  const result = publishRelease(source, store, 'release-a'); assert.equal(verifyRelease(result).manifest.id, 'release-a');
  assert.throws(() => publishRelease(source, store, 'release-a'), /exists/);
  assert.notEqual(fs.statSync(path.join(source, 'dist/server/main.js')).ino, fs.statSync(path.join(result, 'dist/server/main.js')).ino);
});
test('input copy is explicit and hash-bound; nested/aliased/protected outputs rejected', t => {
  const dir = fixture(t), source = path.join(dir, 'source'), output = path.join(dir, 'output');
  fs.mkdirSync(source); put(source, 'package.json', '{}'); put(source, '.env', 'not copied');
  const input = { revision: 'synthetic', files: [{ path: 'package.json', sha256: hash('{}') }] };
  copyInput(source, output, input, [path.join(dir, 'live')]);
  assert.equal(fs.existsSync(path.join(output, '.env')), false);
  assert.throws(() => copyInput(source, path.join(source, 'nested'), input, []), /overlap/);
  assert.throws(() => copyInput(source, path.join(dir, 'bad'), { ...input, files: [{ path: '../outside', sha256: hash('') }] }, []), /path/);
  assert.throws(() => copyInput(source, path.join(dir, 'live'), input, [path.join(dir, 'live')]), /protected/);
  assert.throws(() => copyInput(source, path.join(dir, 'wrong'), { ...input, files: [{ path: 'package.json', sha256: hash('wrong') }] }, []), /hash/);
});

function machine(options = {}) {
  let now = options.initialNow ?? 0, saved = options.saved ?? null, selected = 'a'; const calls = [];
  const plan = { job: 'job-1', from: 'a', to: 'b', generation: 1 };
  const clock = { now: () => now, boot: () => 'boot-1' };
  const store = { read: () => saved, save: s => { saved = structuredClone(s); } };
  const adapter = {
    async preflight() { calls.push('preflight'); if (options.preflight) throw Error('preflight'); },
    async action(name, release, context) {
      calls.push(name + ':' + release);
      now += options.delays?.[name] ?? 1;
      if (options.fail === name || options.rollbackFail && name === 'restore') throw Error(name);
      if (name === 'verifyCandidate' && options.write) options.write();
      if (now > context.deadline) throw Error('deadline');
    },
    async commit() { calls.push('commit'); selected = 'b'; },
    async selected() { return selected; },
  };
  return { plan, clock, store, adapter, calls, get state() { return saved; }, get selected() { return selected; } };
}
test('normal transition commits only after candidate composite verification', async () => {
  const m = machine(); const s = await transition(m); assert.equal(s.result, 'applied');
  assert.ok(m.calls.indexOf('verifyCandidate:b') < m.calls.indexOf('commit'));
  assert.equal(m.selected, 'b'); assert.equal(s.candidateAttempts, 1);
});
for (const fail of ['maintenance', 'candidateApp', 'verifyApp', 'candidateProxy', 'verifyCandidate']) {
  test('candidate failure at ' + fail + ' cancels before one A recovery', async () => {
    const m = machine({ fail }); const s = await transition(m); assert.equal(s.result, 'rolled-back');
    assert.ok(m.calls.indexOf('cancel:b') < m.calls.indexOf('restore:a'));
    assert.ok(m.calls.indexOf('restore:a') < m.calls.indexOf('verifyRecovery:a'));
    assert.equal(m.selected, 'a'); assert.equal(s.recoveryAttempts, 1);
  });
}
test('failed rollback/manual, preflight rejection, deadline and cleanup are truthful', async () => {
  const bad = machine({ fail: 'candidateApp', rollbackFail: true }); assert.equal((await transition(bad)).result, 'manual-required');
  const rejected = machine({ preflight: true }); await assert.rejects(() => transition(rejected), /preflight/); assert.deepEqual(rejected.calls, ['preflight']);
  const late = machine({ delays: { verifyCandidate: 90_001 } }); assert.equal((await transition(late)).result, 'rolled-back');
  const cleanup = machine({ fail: 'cleanup' }); assert.equal((await transition(cleanup)).result, 'applied-cleanup-required');
  assert.equal(cleanup.calls.includes('restore:a'), false);
});
test('interrupted same job resumes only recovery, preserves deadline, rejects other job/boot', async () => {
  const saved = { ...machine().plan, boot: 'boot-1', t0: 0, result: 'running', phase: 'candidate', candidateAttempts: 1, recoveryAttempts: 0, resumes: 0 };
  const m = machine({ saved }); const s = await transition({ ...m, resume: true }); assert.equal(s.result, 'rolled-back');
  assert.equal(s.t0, 0); assert.equal(s.resumes, 1); assert.equal(m.calls.includes('candidateApp:b'), false);
  await assert.rejects(() => transition({ ...machine({ saved }), plan: { ...m.plan, job: 'other' }, resume: true }), /job/);
  await assert.rejects(() => transition({ ...machine({ saved }), clock: { now: () => 0, boot: () => 'different' }, resume: true }), /boot/);
});
test('recovery probe budget and global overflow are finite', async () => {
  for (const [delay, result] of [[119_999, 'rolled-back'], [300_001, 'manual-required']]) {
    const m = machine({ fail: 'candidateApp', delays: { verifyRecovery: delay } }); assert.equal((await transition(m)).result, result);
  }
  const saved = { ...machine().plan, boot: 'boot-1', t0: 0, result: 'running', phase: 'recovery', candidateAttempts: 1, recoveryAttempts: 1, resumes: 1 };
  await assert.rejects(() => transition({ ...machine({ saved }), resume: true }), /resume/);
});
test('committed resume rechecks current health; 300000ms passes and 300001ms fails', async () => {
  const saved = { ...machine().plan, boot: 'boot-1', t0: 0, result: 'running', phase: 'candidate', candidateVerified: true, candidateAttempts: 1, recoveryAttempts: 0, resumes: 0 };
  for (const [start, result] of [[299_999, 'applied-cleanup-required'], [300_000, 'manual-required']]) {
    const m = machine({ saved, initialNow: start }); m.adapter.selected = async () => 'b';
    assert.equal((await transition({ ...m, resume: true })).result, result);
    assert.equal(m.calls.includes('restore:a'), false);
  }
  const unhealthy = machine({ saved, fail: 'verifyCandidate' }); unhealthy.adapter.selected = async () => 'b';
  assert.equal((await transition({ ...unhealthy, resume: true })).result, 'manual-required');
});
test('candidate command timeout enters recovery immediately; stale generation rejected', async () => {
  const late = machine({ delays: { maintenance: 8_001 } }); assert.equal((await transition(late)).result, 'rolled-back');
  assert.equal(late.calls.includes('candidateApp:b'), false);
  const saved = { ...machine().plan, generation: 2, boot: 'boot-1', result: 'running', resumes: 0 };
  await assert.rejects(() => transition({ ...machine({ saved }), resume: true }), /generation/);
});
test('rollback never restores synthetic current data', async () => {
  const data = { value: 'old' }; const m = machine({ fail: 'candidateProxy' });
  const act = m.adapter.action; m.adapter.action = async (...args) => { if (args[0] === 'verifyApp') data.value = 'new'; return act(...args); };
  assert.equal((await transition(m)).result, 'rolled-back'); assert.equal(data.value, 'new');
});
test('actual worker exit leaves a durable journal that resumes only A recovery', async t => {
  const dir = fixture(t), journal = path.join(dir, 'journal.json'), m = machine();
  const filesUrl = pathToFileURL(path.resolve('deploy/ds030/lib/files.mjs')).href;
  const engineUrl = pathToFileURL(path.resolve('deploy/ds030/lib/transition.mjs')).href;
  const code = [
    'import { atomicJson } from ' + JSON.stringify(filesUrl) + ';',
    'import { transition } from ' + JSON.stringify(engineUrl) + ';',
    'const plan = ' + JSON.stringify(m.plan) + ';',
    'await transition({plan, clock:{now:()=>0,boot:()=>"boot-1"},store:{read:()=>null,save:s=>atomicJson(process.argv[1],s)},adapter:{preflight:async()=>{},action:async n=>{if(n==="candidateApp")process.exit(17)},commit:async()=>{},selected:async()=>"a"}});'
  ].join('\n');
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code, journal], { encoding: 'utf8' });
  assert.equal(result.status, 17); const state = json(journal); assert.equal(state.operation, 'candidateApp'); assert.equal(state.operationStarted, true);
  const store = { read: () => json(journal), save: s => atomicJson(journal, s) };
  const resumed = await transition({ ...m, store, resume: true }); assert.equal(resumed.result, 'rolled-back');
  assert.equal(resumed.t0, 0); assert.equal(m.calls.includes('candidateApp:b'), false); assert.equal(json(journal).resumes, 1);
});
````

### tests/ds030/adapter.test.mjs

SHA-256: 7845e14ce583fef7ebbdebad783d4f1214f9b467445b237cf0074a162b02a798

````javascript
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
````

### deploy/ds030/templates/app-persistent.conf.in

SHA-256: 1cf88c22574fb3948ef66cd4c83249b988842bc4cf593ebd5ece6a11058de6e3

````ini
[Service]
WorkingDirectory=/opt/notify-me-release/selected
ExecStart=
ExecStart=/opt/notify-me-release/selected/runtime/bin/node /opt/notify-me-release/selected/dist/server/main.js
# Existing EnvironmentFile, UMask and supervisor policy are inherited.
````

### deploy/ds030/templates/proxy-persistent.conf.in

SHA-256: 9de246897c86f888c79d1ecd639ca87235cbd61ceffaf8d134e96fcff003a317

````ini
[Service]
ExecStart=
ExecStart=/opt/notify-me-release/tools/@TOOL_ID@/caddy run --config /opt/notify-me-release/selected/ops/Caddyfile
# Keep admin off in the approved Caddyfile; never add --resume.
````

### deploy/ds030/templates/transition.conf.in

SHA-256: 1a664cd5b73a20f4b75c759f1df36cab74563d961bdd5ca534a9a779a1f0cbda

````ini
[Unit]
StartLimitIntervalSec=300s
StartLimitBurst=2
[Service]
TimeoutStartSec=4s
TimeoutStopSec=4s
SendSIGKILL=yes
KillMode=control-group
RestartSec=1s
# The controller adds the exact approved absolute WorkingDirectory/ExecStart.
# reset-failed is restricted to candidate/recovery preparation, never a loop.
````

### deploy/ds030/profile.example.json

SHA-256: 48c792685ee422a9f1d046f29416cc4306cbcb625d48e3b16d2d2bd8892b92bf

````json
{
  "root": "/opt/notify-me-release",
  "state": "/var/lib/notify-me-release",
  "uid": 12345,
  "user": "operator",
  "home": "/home/operator",
  "controlId": "verified-control",
  "node": "/opt/notify-me-release/tools/verified-tools/node",
  "caddy": "/opt/notify-me-release/tools/verified-tools/caddy",
  "nodeHash": "0000000000000000000000000000000000000000000000000000000000000000",
  "caddyHash": "0000000000000000000000000000000000000000000000000000000000000000",
  "database": "/home/operator/.local/share/notify-me-mobile/notify.sqlite",
  "deleteJournal": "/home/operator/.local/share/notify-me-mobile/delete-journal.sqlite",
  "environmentFiles": ["/home/operator/.config/notify-me/runtime.env", "/home/operator/.config/notify-me/new-installation/operations.env"],
  "persistentReferences": {}
}
````

### deploy/ds030/job.example.json

SHA-256: a436e4ac98e4b61b3437ea989dfb022daabdb936e91eea7ba911166113844bab

````json
{
  "job": "approved-job",
  "from": "verified-a",
  "to": "verified-b",
  "generation": 1,
  "profileHash": "0000000000000000000000000000000000000000000000000000000000000000",
  "manifests": {
    "verified-a": "0000000000000000000000000000000000000000000000000000000000000000",
    "verified-b": "0000000000000000000000000000000000000000000000000000000000000000"
  },
  "configHashes": {
    "/home/operator/.config/systemd/user/notify-me.service.d/80-ds030-release.conf": "0000000000000000000000000000000000000000000000000000000000000000",
    "/home/operator/.config/systemd/user/notify-me-proxy.service.d/80-ds030-release.conf": "0000000000000000000000000000000000000000000000000000000000000000"
  },
  "baselineVerified": false,
  "approval": { "id": "", "scope": "service-transition" }
}
````

### deploy/ds030/README.md

SHA-256: abf212c1211f888119691f91875c977da1e9adb001de8f7d881e6bb44c7566f0

````markdown
# DS-030 로컬 릴리스 도구

이 디렉터리는 개발 빌드와 사용 릴리스를 분리하는 도구·템플릿이다. **현재 운영에는 설치하지 않았다.** 저장소 사본을 sudo로 실행해도 서비스 제어는 거부된다. 설치 경로·root 소유 프로파일·고정 도구·작업 승인과 실제 호스트 검증이 필요하다.

## 검증

`node --test tests/ds030/*.test.mjs`는 합성 파일과 가짜 서비스 적용부로 실행한다. 운영 unit·사용 DB·실제 계정을 시험하지 않는다. 기존 앱 CI는 이 명령과 기존 verify:u1을 모두 실행한다.

## 독립 빌드

`node scripts/ds030-verify-isolated.mjs --plan --file <승인된-build-plan.json>`을 사용한다. 계획은 job, source(절대 경로), workingBytes(최대 동시 증가분 추정, 최소 1GiB), input.revision, input.files[{path,sha256}]를 담는다. 파일 목록은 별도 검토로 확정하며 전체 미커밋 트리를 자동 선택하지 않는다.

소스의 .local/ds030/<job>/source로 명시한 파일만 복사한다. 기존 경로·의존물·DB와 겹침을 거부하고 운영/provider 환경을 상속하지 않는다. 파일 목록/해시·메모리·디스크·실제 cgroup CPU/메모리/nice 제한을 확인한 뒤 npm ci와 verify:u1을 실행한다. 테스트 DB/키는 기존 synthetic fixture가 만든다. 성공/실패와 사용 서비스 전후 불변 확인은 해당 작업의 evidence/verification.json에 남긴다. 복사본은 자동 삭제하지 않는다.

## 릴리스 봉인과 게시

비특권 작업 공간에서 dist/server·dist/web·독립 node_modules·runtime/bin/node·package.json·ops/Caddyfile·ops/maintenance.Caddyfile을 준비한다. 실제 경로로 구체화한 Caddy 설정은 기존 접속·헤더·라우팅·내부 차단을 보존하고 admin off를 유지한다. 환경/DB/키/백업은 묶지 않는다. 내부 링크만 허용하며 hardlink·외부 링크·특수 파일·추가/누락/변조 파일을 거부한다.

`node deploy/ds030/release-control.mjs seal --source <준비한-번들> --metadata <입력-메타데이터.json>`은 id·revision·architecture·필수 inputDigest(SHA-256)를 받아 manifest.json을 작성한다. 앱/의존물 코드를 root로 실행하지 않는다. 봉인은 기동·자료 호환·화면 검증을 대신하지 않는다.

관리자 게시 입력은 이미 root가 소유하고 모든 부모/파일이 비특권 사용자에게 쓰기 불가능한 staging/<job>/payload여야 한다. 비특권 디렉터리를 root로 무작정 복사/추출하는 설치 절차는 제공하지 않는다. 안전한 인수·설치 방법과 권한 검증은 다음 환경 준비 단계에서 구체화한다. publish는 검증한 고정 해시로 새 ID만 게시하고 기존 ID를 덮지 않는다.

## 관리자 제어

설치될 경로는 /opt/notify-me-release/control/<control-id>/release-control.mjs다. root 소유 /var/lib/notify-me-release/profile.json과 jobs/<job>/plan.json을 읽는다. profile.example.json·job.example.json은 일부러 유효하지 않은 예시이며 그대로는 실행되지 않는다. 실제 비밀은 이 파일에 넣지 않는다.

| 명령 | 용도 |
|---|---|
| plan --job <job> | 고정 계획·manifest·설정 읽기 전용 확인 |
| publish --job <job> | 신뢰된 staging에서 새 완료 릴리스 게시 |
| begin --job <job> --from <A> --to <B> | 별도 서비스 전환 승인 뒤 독립 관리자 작업 시작 |
| resume --job <job> | 같은 작업·마감으로 최대 1회 재개, 후보 반복 금지 |
| verify --job <job> --release <A또는B> | 로컬 health·PID/cwd/실행 파일·포트·웹 해시·영속 참조의 복합 확인 |
| status --job <job> | 과거 작업 결과와 현재 선택 표시. 현재 준비 상태는 verify로 별도 확인 |
| cleanup --job <job> | 건강한 선택 확인 뒤 자기 임시 설정만 제거 |
| recover --job <job> --to <A> | 자동 조정 작업이 멈춘 뒤 별도 수동 승인으로 A 복구 |

명령은 설치된 고정 Node로 실행한다. 실제 도구·단위·설치 값과 실행 명령은 적용 승인 자료에서 확정한다. root가 제어 도구를 실행한다는 사실이 업무 자료에 대한 OS 권한을 없애지는 않는다. root 소유 설치 파일·권한 검사와 허용된 경로/명령 인터페이스를 함께 적용한다.

## 복구와 시간

처음 서비스 재시작을 요청하기 전부터 단조 경과를 기록한다. 후보 90초(명령 30/확인 60), 복구 180초(명령 60/확인 120), 마무리 30초다. 명령은 프로세스 그룹까지 한정 종료하며 systemd에 남은 job은 별도로 취소/종료 확인한다. 복구는 프록시 중지→후보 종료 확인→A 설정 고정→두 대상의 한정 reset-failed→앱 A 확인→프록시 A 기동 순서다. 초기화/기동이 불확실하면 반복하지 않고 수동 대응으로 끝낸다.

수동 대응 때 자동 관리자 작업 notify-me-release-<job>.service가 inactive/failed인지 먼저 확인한다. 필요하면 해당 관리자 작업만 stop하고 상태를 재확인한다. jobs/<job>/manual-approval.json에 별도 승인 id, scope=manual-recovery, release=A를 기록한 뒤 recover를 실행한다. 같은 수동 승인 ID는 다시 사용하지 않는다. 자동 작업과 동일 flock을 사용하며 새 수동 작업의 시간을 자동 300초 성공으로 소급하지 않는다.

DB·계정·키·권위 볼륨·백업을 복원/초기화하는 명령은 없다. 실패 시 기존 자료와 증거를 보존한다. 공개 로그에는 고정 결과/오류 분류만 남기고 환경·업무 데이터·원본 설정을 출력하지 않는다.

## 적용 전 남은 조건

이번 구현의 로직 시험과 실제 systemd/Caddy·권한·ARM64·부팅·300초 실측은 다르다. 다음 환경 준비에서 비운영 unit/포트/루트의 적용부 구성과 리허설을 완성해야 한다. 초기 이관에는 현재 화면을 보존하는 A의 기동/자료 호환 증거와 명시적 원본 PID/실행·프록시 경로/해시, initialBaselineAcknowledged가 필요하다. 이를 현재 API 메모리의 동일 버전 증거로 해석하지 않는다. 실제 관리자 설치·서비스 변경은 구체 적용 승인 뒤에만 수행한다.
````

### .github/workflows/u1-app-ci.yml

SHA-256: d8f33e86724496f6f20992de576de6be4db280bf49c75e54a5992de669382cee

````yaml
name: Notify Me application checks

on:
  push:
    paths:
      - 'src/**'
      - 'prisma/**'
      - 'tests/**'
      - 'package*.json'
      - 'index.html'
      - '*config.ts'
      - 'tsconfig*.json'
      - 'deploy/u1/**'
      - 'deploy/u5/**'
      - 'deploy/ds030/**'
      - 'scripts/**'
      - '.github/workflows/u1-app-ci.yml'
  pull_request:
    paths:
      - 'src/**'
      - 'prisma/**'
      - 'tests/**'
      - 'package*.json'
      - 'index.html'
      - '*config.ts'
      - 'tsconfig*.json'
      - 'deploy/u1/**'
      - 'deploy/u5/**'
      - 'deploy/ds030/**'
      - 'scripts/**'
      - '.github/workflows/u1-app-ci.yml'
  workflow_dispatch:

permissions:
  contents: read

jobs:
  verify-u1:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - name: 호스팅 실행기 확인
        run: test "$RUNNER_ENVIRONMENT" = 'github-hosted'
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - name: 검증 입력과 실행 환경 기록
        run: |
          git rev-parse HEAD
          node --version
          uname -sm
      - run: npm ci
      - name: 릴리스 분리 도구 테스트
        run: node --test tests/ds030/*.test.mjs
      - run: sudo apt-get update && sudo apt-get install -y caddy
      - run: npx playwright install --with-deps chromium
      - run: npm run verify:u1
````

## Assumptions & Open Questions

실제 root 설치·ARM64 패키지·비운영 실제 systemd/Caddy·부팅·300초 실측은 미수행이다. 이 사본의 코드를 운영에서 바로 실행할 승인으로 취급하지 않는다.
