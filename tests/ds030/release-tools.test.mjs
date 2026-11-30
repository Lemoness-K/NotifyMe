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
