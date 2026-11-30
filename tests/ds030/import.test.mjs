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
