---
layout: review
title: "DS-030 환경 보완 코드 검토 사본"
source_path: "aidlc/spaces/default/intents/261127-release-build-isolation/operation/environment-provisioning/implementation-review.md"
permalink: "/reviews/261127-release-build-isolation/environment-provisioning/20261130-083047997041/05-implementation-review/"
---

# DS-030 환경 보완 코드 검토 사본

## Sources

- [검증 보고서](validation-report.md), [환경 목록](environment-inventory.md), [설치·복구 절차](installation-and-recovery.md), [이전 승인 구현](../deployment-pipeline/implementation-review.md).
- 원격 승인 커밋 5a6824b 이후 이번 단계에서 보완한 파일의 실제 내용과 SHA-256이다. 이 파일 작성은 운영 설치·전환을 뜻하지 않는다. 제품 소스·다른 세션 변경·비밀값·실행 시 생성한 자료·감사 기록·단계 일지는 포함하지 않는다.
- 변경 목적은 짧고 숨김이 아닌 독립 출력, 전용 시험 자원·프로세스 정리, 안전한 staging 인수와 게시 내구성, 실제 Caddy/systemd 동작 및 재개 뒤 정리의 보완이다. 시험 적용부는 운영 CLI에서 가져오지 않는다.

## 파일 목록

| 파일 | SHA-256 |
|---|---|
| .gitignore | fc9a0032db76162bc3238b3650e455153f88d9088779c0674d20a38b56209682 |
| deploy/ds030/release-control.mjs | e1813214c1577e6711f878d52fbd52cc5a7f6463d0b88c482d3f7896f8c8db94 |
| deploy/ds030/lib/files.mjs | 7d762f82c55d6daac18009360ebeb4e0559f93182e5b376e1880c96679e34459 |
| deploy/ds030/lib/import.mjs | ef9a117a05f2f535e87e21270b14a3d8bfc15a404f5319b1728a3d392db83652 |
| deploy/ds030/lib/systemd.mjs | f4d8ee3295fcba7fafe3cf42ebd6f06f38edad137c75de3c9e22b39fd268f0fb |
| deploy/ds030/lib/transition.mjs | 93dd2178252fe9f9ac08af8bcc07be717c2cb31afdf4b916ed7ca85fccd5a082 |
| deploy/ds030/lib/rehearsal.mjs | b15d41e5dc525b87c07440444dcf97d88c849a9eb081d75680a34aff917eb3da |
| deploy/ds030/templates/proxy-persistent.conf.in | 591324fdf0a95687b3f22efc043a3505a967b0e86dbf974b5e6d3cc33be5b178 |
| deploy/ds030/job.example.json | a41665fdb9394f379f0300a6aac6d5d2ea04ff6de22dbc32d592dafe105f79d4 |
| deploy/ds030/README.md | 3402a1c4244d2a3ddd5ff7c952e56387a4e5008a52773bcd6f4a6c59d615dd87 |
| scripts/ds030-verify-isolated.mjs | dd8cca51c4c8ce82f9b1525c2ce839dc60b0835f72ce600ba64400a7a1bfb3dd |
| scripts/ds030-rehearse.mjs | d6a47ca061ece584008d337d337d6b9a6df14f97fe97ad2b3581446f55738d95 |
| tests/ds030/adapter.test.mjs | 5b6b94af90c563178d65cfe8f57b69443fea544da1a5512f2e1dfc5222a21a1c |
| tests/ds030/environment.test.mjs | 714837ac34b3fb90afd0e17dccd4bd7ce20e25e199c62965cb60d19c55466a28 |
| tests/ds030/import.test.mjs | c201ee4cda3e1827c81c414102d0822b74547293ea84584574c9851dbedba88b |
| tests/ds030/release-tools.test.mjs | d72a323ba333e65a5cd715c79f5403d0e6a3d917612ff7cecb2dd541bd77f2f4 |

## 검토 기준

도구 테스트 42개와 구문 검사가 통과했다. 실제 비운영 정상/실패/중단 재개 증거와 로컬 E2E 미통과 1건은 검증 보고서에서 구분한다. root 소유 설치·서비스 UID 쓰기 거부·초기 A/B·운영 부팅/성능은 미수행이다. 코드 검토 사본을 실제 운영 성공 증거로 대체하지 않는다.

## .gitignore

SHA-256: fc9a0032db76162bc3238b3650e455153f88d9088779c0674d20a38b56209682

````text
node_modules/
dist/
coverage/
playwright-report/
test-results/
.local/
.u1-db-*/
src/server/generated/
.env
.env.local
.env.*.local

# BEGIN AI-DLC:gitignore
# AI-DLC: local working files
aidlc/active-space
aidlc/spaces/*/intents/active-intent
aidlc/.aidlc-clone-id
aidlc.settings.local.json
aidlc/.aidlc-unit-scope.json
aidlc/.aidlc-unit-parked
aidlc/.aidlc-claim-generations.json
aidlc/.aidlc-unit-participant
aidlc/.aidlc-claim-registry.json
aidlc/.aidlc-unit-releases/
aidlc/.aidlc-unit-merges/
aidlc/.aidlc-active-space-*.tmp
aidlc/active-memory/
aidlc/.aidlc-sessions/
aidlc/.aidlc-request-text/
aidlc/spaces/*/intents/.aidlc-*
**/aidlc/spaces/*/intents/**/.aidlc-engine/
**/aidlc/spaces/*/intents/**/.aidlc-sensors/
aidlc/spaces/*/knowledge/documentkb/.journal/
aidlc/spaces/*/knowledge/.sources.local.json
aidlc/spaces/*/intents/*/runtime-graph.json
aidlc/spaces/*/intents/*/.aidlc-*
aidlc/diagnostics/
# END AI-DLC:gitignore

# DS-030 independent build, browser and synthetic test artifacts
/ds030-work/
````

## deploy/ds030/release-control.mjs

SHA-256: e1813214c1577e6711f878d52fbd52cc5a7f6463d0b88c482d3f7896f8c8db94

````javascript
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
````

## deploy/ds030/lib/files.mjs

SHA-256: 7d762f82c55d6daac18009360ebeb4e0559f93182e5b376e1880c96679e34459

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
export function syncDirectories(root, sync = fs.fsyncSync) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) if (entry.isDirectory()) syncDirectories(path.join(root, entry.name), sync);
  const fd = fs.openSync(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
  try { sync(fd); } finally { fs.closeSync(fd); }
}
export function publishRelease(source, store, release, sync = fs.fsyncSync) {
  id(release); separate(source, store); const verified = verifyRelease(source);
  if (verified.manifest.id !== release) throw Error('release id mismatch'); fs.mkdirSync(store, { recursive: true, mode: 0o755 });
  const dest = path.join(store, release); if (fs.existsSync(dest)) throw Error('release exists');
  const tmp = path.join(store, '.stage-' + randomUUID()); fs.mkdirSync(tmp, { mode: 0o700 });
  try {
    for (const item of verified.manifest.files) {
      const file = path.join(tmp, item.path); fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o755 });
      if (item.link !== undefined) fs.symlinkSync(item.link, file);
      else { fs.copyFileSync(path.join(source, item.path), file, fs.constants.COPYFILE_EXCL); fs.chmodSync(file, item.executable ? 0o755 : 0o644); const fd = fs.openSync(file, 'r'); try { sync(fd); } finally { fs.closeSync(fd); } }
    }
    fs.copyFileSync(path.join(source, 'manifest.json'), path.join(tmp, 'manifest.json')); fs.chmodSync(path.join(tmp, 'manifest.json'), 0o644);
    const manifestFd = fs.openSync(path.join(tmp, 'manifest.json'), 'r'); try { sync(manifestFd); } finally { fs.closeSync(manifestFd); }
    verifyRelease(tmp, verified.digest); fs.chmodSync(tmp, 0o755);
    syncDirectories(tmp, sync);
    if (fs.existsSync(dest)) throw Error('release exists'); fs.renameSync(tmp, dest);
    const fd = fs.openSync(store, 'r'); try { sync(fd); } finally { fs.closeSync(fd); } return dest;
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true, force: true }); }
}
export function copyInput(source, output, input, protectedPaths) {
  const nested = path.relative(fs.realpathSync(source), canonicalFuture(output));
  if (!/^(?:\.local\/ds030|ds030-work)\/[A-Za-z0-9_-]+\/source$/.test(nested)) separate(source, output);
  for (const p of protectedPaths) { try { separate(output, p); } catch { throw Error('protected output'); } }
  if (fs.existsSync(output)) throw Error('output exists');
  if (!input.revision || !Array.isArray(input.files) || !input.files.length) throw Error('explicit input required');
  const checked = [], names = new Set();
  for (const row of input.files) {
    relative(row.path); if (names.has(row.path) || /(^|\/)(\.env[^/]*|node_modules|dist|\.git|\.local|ds030-work)(\/|$)|\.(sqlite|db|pem|key)$/.test(row.path)) throw Error('forbidden input path'); names.add(row.path);
    const file = path.join(source, row.path); inside(source, file); const st = fs.lstatSync(file);
    if (!st.isFile() || st.nlink !== 1) throw Error('input must be independent regular file');
    const bytes = fs.readFileSync(file); if (digest(bytes) !== row.sha256) throw Error('input hash mismatch'); checked.push([row.path, bytes]);
  }
  fs.mkdirSync(output, { recursive: false, mode: 0o700 });
  for (const [rel, bytes] of checked) { const dest = path.join(output, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, bytes, { flag: 'wx' }); }
}
````

## deploy/ds030/lib/import.mjs

SHA-256: ef9a117a05f2f535e87e21270b14a3d8bfc15a404f5319b1728a3d392db83652

````javascript
import * as fs from 'node:fs';
import path from 'node:path';
import { digest, relative, separate, verifyRelease, syncDirectories } from './files.mjs';

// Every source component is opened beneath an already-held directory descriptor.
// Renaming a user-owned parent or replacing it with a symlink cannot redirect reads.
function directory(file) {
  if (!path.isAbsolute(file) || path.resolve(file) !== file) throw Error('canonical import path required');
  let fd = fs.openSync('/', fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    for (const part of file.split('/').filter(Boolean)) {
      const next = fs.openSync('/proc/self/fd/' + fd + '/' + part, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
      fs.closeSync(fd); fd = next;
    }
    return fd;
  } catch (error) { fs.closeSync(fd); throw error; }
}
function readRegular(rootFd, name) {
  relative(name); const parts = name.split('/'); let parent = fs.openSync('/proc/self/fd/' + rootFd, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
  try {
    for (const part of parts.slice(0, -1)) {
      const next = fs.openSync('/proc/self/fd/' + parent + '/' + part, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW); fs.closeSync(parent); parent = next;
    }
    const fd = fs.openSync('/proc/self/fd/' + parent + '/' + parts.at(-1), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    try {
      const before = fs.fstatSync(fd);
      if (!before.isFile() || before.nlink !== 1 || before.size > 256 * 1024 ** 2) throw Error('regular bounded independent input required');
      const bytes = fs.readFileSync(fd), after = fs.fstatSync(fd);
      if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.mtimeMs !== after.mtimeMs || after.nlink !== 1) throw Error('import input changed'); return bytes;
    } finally { fs.closeSync(fd); }
  } finally { fs.closeSync(parent); }
}
export function importSealed(source, dest, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected)) throw Error('approved manifest digest required');
  separate(source, dest);
  const rootFd = directory(source); let created = false;
  try {
    const bytes = readRegular(rootFd, 'manifest.json');
    if (bytes.length > 4 * 1024 ** 2 || digest(bytes) !== expected) throw Error('manifest digest mismatch');
    const manifest = JSON.parse(bytes);
    if (manifest.format !== 1 || !Array.isArray(manifest.files)) throw Error('invalid import manifest');
    fs.mkdirSync(dest, { mode: 0o700 }); created = true;
    const names = new Set();
    for (const row of manifest.files) {
      relative(row.path); if (names.has(row.path)) throw Error('duplicate manifest path'); names.add(row.path);
      const file = path.join(dest, row.path); fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o755 });
      if (row.link !== undefined) {
        if (typeof row.link !== 'string' || path.isAbsolute(row.link) || !path.resolve(path.dirname(file), row.link).startsWith(dest + '/')) throw Error('relative internal link required');
        fs.symlinkSync(row.link, file);
      } else {
        const content = readRegular(rootFd, row.path); if (digest(content) !== row.sha256) throw Error('import payload changed');
        const fd = fs.openSync(file, 'wx', row.executable ? 0o755 : 0o644);
        try { fs.writeFileSync(fd, content); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      }
    }
    const fd = fs.openSync(dest + '/manifest.json', 'wx', 0o644);
    try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    verifyRelease(dest, expected);
    syncDirectories(dest);
    const parentFd = fs.openSync(path.dirname(dest), 'r'); try { fs.fsyncSync(parentFd); } finally { fs.closeSync(parentFd); }
    return dest;
  } catch (error) { if (created) fs.rmSync(dest, { recursive: true, force: true }); throw error; }
  finally { fs.closeSync(rootFd); }
}
````

## deploy/ds030/lib/systemd.mjs

SHA-256: f4d8ee3295fcba7fafe3cf42ebd6f06f38edad137c75de3c9e22b39fd268f0fb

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
export function unloadedReset(unit) { return { exitCode: 1, stderr: 'Failed to reset failed state of unit ' + unit + ': Unit ' + unit + ' not loaded.' }; }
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
````

## deploy/ds030/lib/transition.mjs

SHA-256: 93dd2178252fe9f9ac08af8bcc07be717c2cb31afdf4b916ed7ca85fccd5a082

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
    } catch { save({ result: 'manual-required', error: 'recovery-or-deadline-failed', recoveryFailureOperation: state.operation, finished: clock.now() }); }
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
    else {
      await recovery();
      if (state.result === 'rolled-back') {
        try {
          await adapter.action('cleanup', plan.from, { deadline: state.t0 + 300_000, remaining: () => Math.max(0, state.t0 + 300_000 - clock.now()) });
          save({ cleanupRequired: false });
        } catch { save({ cleanupRequired: true }); }
      }
    }
    return state;
  }
  try {
    await act('maintenance', plan.to, 8_000);
    await act('candidateApp', plan.to, 8_000);
    await act('verifyApp', plan.to, 60_000, true);
    await act('candidateProxy', plan.to, 8_000);
    await act('verifyCandidate', plan.to, 60_000, true);
    save({ candidateVerified: true, operation: 'commit', operationStarted: true });
    if (clock.now() > state.t0 + 90_000) throw Error('deadline');
    await adapter.commit(plan.to);
    if (clock.now() > state.t0 + 300_000) throw Error('deadline');
    save({ result: 'applied', cleanupRequired: true, operationStarted: false, finished: clock.now() });
  } catch (error) {
    save({ candidateFailureOperation: state.operation, candidateError: /^(?:command |action |readiness |maintenance )?deadline$/.test(error?.message ?? '') ? 'candidate-deadline' : 'candidate-action-failed' });
    await recovery();
  }
  if (state.result === 'applied' || state.result === 'rolled-back') {
    try { await adapter.action('cleanup', state.result === 'applied' ? plan.to : plan.from, { deadline: state.t0 + 300_000, remaining: () => Math.max(0, state.t0 + 300_000 - clock.now()) }); save({ cleanupRequired: false }); }
    catch { if (state.result === 'applied') save({ result: 'applied-cleanup-required' }); else save({ cleanupRequired: true }); }
  }
  return state;
}
````

## deploy/ds030/lib/rehearsal.mjs

SHA-256: b15d41e5dc525b87c07440444dcf97d88c849a9eb081d75680a34aff917eb3da

````javascript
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
````

## deploy/ds030/templates/proxy-persistent.conf.in

SHA-256: 591324fdf0a95687b3f22efc043a3505a967b0e86dbf974b5e6d3cc33be5b178

````text
[Service]
ExecStart=
ExecStart=/opt/notify-me-release/tools/@TOOL_ID@/caddy run --config /opt/notify-me-release/selected/ops/Caddyfile --adapter caddyfile
# Keep admin off in the approved Caddyfile; never add --resume.
````

## deploy/ds030/job.example.json

SHA-256: a41665fdb9394f379f0300a6aac6d5d2ea04ff6de22dbc32d592dafe105f79d4

````json
{
  "job": "approved-job",
  "from": "verified-a",
  "to": "verified-b",
  "generation": 1,
  "importSource": "/home/operator/sandbox/toyproj_notify_me/.local/ds030/approved-job/bundle",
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

## deploy/ds030/README.md

SHA-256: 3402a1c4244d2a3ddd5ff7c952e56387a4e5008a52773bcd6f4a6c59d615dd87

````markdown
# DS-030 로컬 릴리스 도구

이 디렉터리는 개발 빌드와 사용 릴리스를 분리하는 도구·템플릿이다. **현재 운영에는 설치하지 않았다.** 저장소 사본을 sudo로 실행해도 서비스 제어는 거부된다. 설치 경로·root 소유 프로파일·고정 도구·작업 승인과 실제 호스트 검증이 필요하다.

## 검증

`node --test tests/ds030/*.test.mjs`는 합성 파일과 가짜 서비스 적용부로 실행한다. 운영 unit·사용 DB·실제 계정을 시험하지 않는다. 기존 앱 CI는 이 명령과 기존 verify:u1을 모두 실행한다.

## 독립 빌드

`node scripts/ds030-verify-isolated.mjs --plan --file <승인된-build-plan.json>`을 사용한다. 계획은 짧은 job, source(절대 경로), workingBytes(최대 동시 증가분 추정, 최소 1GiB), input.revision, input.files[{path,sha256}]를 담는다. 깊은 고정 입력 복사본을 읽을 때는 workspace에 이 스크립트가 있는 프로젝트 루트만 지정할 수 있다. 파일 목록은 별도 검토로 확정하며 전체 미커밋 트리를 자동 선택하지 않는다.

workspace(생략 시 source)의 **ds030-work/<job>/source**로 명시한 파일만 복사한다. Unix 소켓 길이 제한이나 숨김 경로 정적 파일 거부에 걸리면 복사 전에 거부한다. 출력 폴더는 Git에서 제외한다. 기존 경로·의존물·DB와 겹침을 거부하고 운영/provider 환경을 상속하지 않는다. 파일 목록/해시·메모리·디스크·실제 cgroup CPU/메모리/nice 제한을 확인한 뒤 npm ci와 verify:u1을 실행한다. HOME·npm cache·브라우저·TMPDIR도 작업 전용이다. prepareBrowser=true는 일반 권한으로 Playwright Chromium을 준비한다. tools.caddy의 source·sha256를 지정하면 해시를 확인한 독립 사본만 테스트에 전달한다. 테스트 DB/키는 기존 synthetic fixture가 만든다. 성공/실패와 사용 서비스 전후 불변 확인은 해당 작업의 evidence/verification.json에 남긴다. 종료 뒤 고유한 ds030-verify-*.scope의 잔여 프로세스도 정리한다. 빌드 복사본은 자동 삭제하지 않는다.

호스트에 브라우저 라이브러리가 없으면 tools.browserLibraries에 {name,source,sha256} 목록을 명시한다. basename만 허용하며 링크·중복·변조 입력을 거부하고 작업 전용 사본을 만든다. LD_LIBRARY_PATH는 해당 시험 자식 프로세스에만 설정한다. 전역 패키지 설치나 기존 시험 라이브러리 수정은 하지 않는다.

글꼴/설정도 없다면 tools.browserFonts의 {name,source,sha256} 목록으로 독립 사본과 전용 fontconfig/cache를 만든다. FONTCONFIG_FILE/PATH는 시험 자식 프로세스에만 설정하며 사용자 전역 설정을 수정하지 않는다.

## 릴리스 봉인과 게시

비특권 작업 공간에서 dist/server·dist/web·독립 node_modules·runtime/bin/node·package.json·ops/Caddyfile·ops/maintenance.Caddyfile을 준비한다. 실제 경로로 구체화한 Caddy 설정은 기존 접속·헤더·라우팅·내부 차단을 보존하고 admin off를 유지한다. 환경/DB/키/백업은 묶지 않는다. 내부 링크만 허용하며 hardlink·외부 링크·특수 파일·추가/누락/변조 파일을 거부한다.

Caddy 실행에는 항상 --adapter caddyfile을 명시한다. maintenance.Caddyfile이라는 이름만으로 형식을 자동 인식한다고 가정하지 않는다. 게시 전 파일·manifest·중첩 디렉터리를 동기화하고 완료 경로의 부모도 동기화한다. 이 저장 완료 확인이 실패하면 성공한 게시로 보고하지 않는다.

`node deploy/ds030/release-control.mjs seal --source <준비한-번들> --metadata <입력-메타데이터.json>`은 id·revision·architecture·필수 inputDigest(SHA-256)를 받아 manifest.json을 작성한다. 앱/의존물 코드를 root로 실행하지 않는다. 봉인은 기동·자료 호환·화면 검증을 대신하지 않는다.

관리자 게시 입력은 이미 root가 소유하고 모든 부모/파일이 비특권 사용자에게 쓰기 불가능한 staging/<job>/payload여야 한다. stage는 보호 계획의 importSource(.local/ds030/<job>/bundle)와 승인 manifest 해시로만 새 private payload를 인수한다. 디렉터리 FD·O_NOFOLLOW·단일 일반 파일·해시를 확인하고 상대 내부 링크를 재구성하며, 앱/패키지 코드를 실행하지 않는다. 저장소 사본의 관리자 실행은 여전히 거부한다. publish는 검증한 고정 해시로 새 ID만 게시하고 기존 ID를 덮지 않는다.

## 관리자 제어

설치될 경로는 /opt/notify-me-release/control/<control-id>/release-control.mjs다. root 소유 /var/lib/notify-me-release/profile.json과 jobs/<job>/plan.json을 읽는다. profile.example.json·job.example.json은 일부러 유효하지 않은 예시이며 그대로는 실행되지 않는다. 실제 비밀은 이 파일에 넣지 않는다.

| 명령 | 용도 |
|---|---|
| plan --job <job> | 고정 계획·manifest·설정 읽기 전용 확인 |
| stage --job <job> | 보호 계획에 고정한 사용자 번들에서 새 private staging으로 안전한 인수 |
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

시작 제한 초기화는 대상별 한 번씩 요청한다. 이미 unload되어 카운터가 없는 대상은 고정 언어의 정확한 해당 unit 진단과 종료 코드만 무해한 결과로 처리한다. 권한 거부·다른 unit·다른 오류는 무시하지 않는다. 중단 후 복구 재개에서도 원래 마감 안에 자기 임시 설정을 정리하고, 정리 실패는 그대로 남긴다.

DB·계정·키·권위 볼륨·백업을 복원/초기화하는 명령은 없다. 실패 시 기존 자료와 증거를 보존한다. 공개 로그에는 고정 결과/오류 분류만 남기고 환경·업무 데이터·원본 설정을 출력하지 않는다.

## 적용 전 남은 조건

실제 systemd/Caddy의 비운영 시험은 `node scripts/ds030-rehearse.mjs --run`으로 분리한다. 새 시험 ID가 자동 생성되며 `--run <새-ID> [success|failed|interrupted]`로 특정 사례도 지정할 수 있다. 일반 권한·전용 이름/루트·loopback 43443/43444·합성 HTTP 앱만 사용하며 운영용 CLI는 시험 적용부를 가져오지 않는다. 같은 작업·기존 unit·경로·포트·관리자 환경에 충돌이 있으면 거부한다. 자기 생성 unit만 정리하며 원격 CI에서 이 실제 호스트 시험을 자동 실행하지 않는다.

로직 시험·합성 리허설과 실제 관리자 권한·제품 ARM64·부팅·운영 300초 실측은 다르다. 초기 이관에는 현재 화면을 보존하는 A의 기동/자료 호환 증거와 명시적 원본 PID/실행·프록시 경로/해시, initialBaselineAcknowledged가 필요하다. 이를 현재 API 메모리의 동일 버전 증거로 해석하지 않는다. 실제 관리자 설치·서비스 변경은 구체 적용 승인 뒤에만 수행한다. 환경 준비 기록의 검증 보고서와 설치·복구 절차를 함께 확인한다.
````

## scripts/ds030-verify-isolated.mjs

SHA-256: dd8cca51c4c8ce82f9b1525c2ce839dc60b0835f72ce600ba64400a7a1bfb3dd

````javascript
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
````

## scripts/ds030-rehearse.mjs

SHA-256: d6a47ca061ece584008d337d337d6b9a6df14f97fe97ad2b3581446f55738d95

````javascript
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
````

## tests/ds030/adapter.test.mjs

SHA-256: 5b6b94af90c563178d65cfe8f57b69443fea544da1a5512f2e1dfc5222a21a1c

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
  const p = validateBuildPlan({ job: 's', source: process.cwd(), input: { revision: 'test' }, workingBytes: 2 ** 30 }); assert.equal(p.output, path.join(process.cwd(), 'ds030-work/s/source'));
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

## tests/ds030/environment.test.mjs

SHA-256: 714837ac34b3fb90afd0e17dccd4bd7ce20e25e199c62965cb60d19c55466a28

````javascript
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
````

## tests/ds030/import.test.mjs

SHA-256: c201ee4cda3e1827c81c414102d0822b74547293ea84584574c9851dbedba88b

````javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import { importSealed } from '../../deploy/ds030/lib/import.mjs';
import { digest, makeManifest, verifyRelease, publishRelease } from '../../deploy/ds030/lib/files.mjs';
import { parse } from '../../deploy/ds030/release-control.mjs';

test('staging command accepts only a job, not arbitrary source or destination options', () => {
  assert.equal(parse(['stage', '--job', 'synthetic']).verb, 'stage');
  assert.throws(() => parse(['stage', '--job', 'synthetic', '--source', '/outside']));
  assert.throws(() => parse(['stage', '--job', '../outside']));
});

function fixture(t) {
  const base = path.resolve('.local/ds030/tests'); fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'import-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = dir + '/source';
  for (const [name, bytes] of Object.entries({ 'dist/server/main.js': 'synthetic', 'dist/web/index.html': '<html/>', 'runtime/bin/node': 'synthetic', 'package.json': '{}', 'ops/Caddyfile': 'synthetic', 'ops/maintenance.Caddyfile': 'synthetic', 'node_modules/example/index.js': 'synthetic' })) {
    const file = source + '/' + name; fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes);
  }
  makeManifest(source, { id: 'synthetic', revision: 'test', architecture: process.arch, inputDigest: digest('test') });
  return { dir, source, expected: verifyRelease(source).digest };
}
test('sealed import copies approved bytes to a new private tree without executing them', t => {
  const f = fixture(t), dest = f.dir + '/staging'; importSealed(f.source, dest, f.expected);
  assert.equal(verifyRelease(dest, f.expected).digest, f.expected);
  assert.notEqual(fs.statSync(dest + '/package.json').ino, fs.statSync(f.source + '/package.json').ino);
  assert.equal(fs.statSync(dest).mode & 0o777, 0o700);
  assert.throws(() => importSealed(f.source, dest, f.expected), /exists/);
});
test('a manifest durability failure prevents publishing a completed release', t => {
  const f = fixture(t), store = f.dir + '/releases';
  const sync = fd => { if (fs.readlinkSync('/proc/self/fd/' + fd).endsWith('/manifest.json')) throw Error('synthetic manifest sync failure'); fs.fsyncSync(fd); };
  assert.throws(() => publishRelease(f.source, store, 'synthetic', sync), /manifest sync failure/);
  assert.equal(fs.existsSync(store + '/synthetic'), false);
});
test('import refuses source aliases, hardlinks, wrong manifests and changed payloads', t => {
  const f = fixture(t); const alias = f.dir + '/alias'; fs.symlinkSync(f.source, alias);
  assert.throws(() => importSealed(alias, f.dir + '/alias-result', f.expected));
  assert.throws(() => importSealed(f.source, f.dir + '/wrong', '0'.repeat(64)));
  fs.writeFileSync(f.source + '/package.json', '{"changed":true}');
  assert.throws(() => importSealed(f.source, f.dir + '/changed', f.expected));
  assert.equal(fs.existsSync(f.dir + '/changed'), false);
  fs.writeFileSync(f.source + '/package.json', '{}'); fs.linkSync(f.source + '/package.json', f.dir + '/hardlink');
  assert.throws(() => importSealed(f.source, f.dir + '/linked', f.expected));
});
test('an internal relative dependency link stays inside the copied sealed tree', t => {
  const f = fixture(t); fs.symlinkSync('example', f.source + '/node_modules/alias');
  makeManifest(f.source, { id: 'synthetic', revision: 'test', architecture: process.arch, inputDigest: digest('test') });
  const hash = verifyRelease(f.source).digest; importSealed(f.source, f.dir + '/staging', hash);
  assert.equal(fs.readlinkSync(f.dir + '/staging/node_modules/alias'), 'example');
  assert.equal(fs.realpathSync(f.dir + '/staging/node_modules/alias/index.js'), f.dir + '/staging/node_modules/example/index.js');
});
````

## tests/ds030/release-tools.test.mjs

SHA-256: d72a323ba333e65a5cd715c79f5403d0e6a3d917612ff7cecb2dd541bd77f2f4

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
    assert.equal(s.candidateFailureOperation, fail); assert.equal(s.candidateError, 'candidate-action-failed');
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
  assert.equal(s.cleanupRequired, false); assert.equal(m.calls.includes('cleanup:a'), true);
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

## Assumptions & Open Questions

이 사본의 코드와 검증 결과를 이번 단계에서 검토한다. 승인 뒤 반영할 커밋과 실제 적용 릴리스는 구분하며, 운영 전환의 남은 조건은 검증 보고서와 설치·복구 절차를 따른다.
