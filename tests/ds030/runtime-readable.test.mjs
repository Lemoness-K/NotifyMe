import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import { SystemdAdapter, UNITS } from '../../deploy/ds030/lib/systemd.mjs';

function fixture(t) {
  const parent = path.resolve('.local/ds030/tests'); fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(parent + '/runtime-readable-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(dir + '/journal', { mode: 0o700 });
  const adapter = new SystemdAdapter({ root: '/opt/notify-me-release', caddy: '/opt/notify-me-release/tools/test/caddy' }, {}, dir + '/journal', {});
  adapter.override = () => dir + '/runtime/user/notify-me.service.d/90-ds030-transition.conf';
  return { dir, adapter };
}

test('root-created runtime configuration stays readable to the user manager under umask 077', t => {
  const { dir, adapter } = fixture(t), previous = process.umask(0o077);
  try { adapter.writeOverride(UNITS.app, 'verified-a'); } finally { process.umask(previous); }
  assert.equal(fs.statSync(adapter.override()).mode & 0o777, 0o644);
  for (const p of ['runtime', 'runtime/user', 'runtime/user/notify-me.service.d']) assert.equal(fs.statSync(dir + '/' + p).mode & 0o777, 0o755);
  assert.equal(fs.statSync(dir + '/journal/notify-me.service.override.json').mode & 0o777, 0o600);
});

test('existing user-private parent permissions are preserved', t => {
  const { dir, adapter } = fixture(t);
  fs.mkdirSync(dir + '/runtime', { mode: 0o700 });
  adapter.writeOverride(UNITS.app, 'verified-a');
  adapter.writeOverride(UNITS.app, 'verified-b');
  assert.equal(fs.statSync(dir + '/runtime').mode & 0o777, 0o700);
  assert.equal(fs.statSync(adapter.override()).mode & 0o777, 0o644);
  assert.match(fs.readFileSync(adapter.override(), 'utf8'), /releases\/verified-b/);
});

test('a linked runtime parent cannot redirect a privileged configuration write', t => {
  const { dir, adapter } = fixture(t);
  fs.mkdirSync(dir + '/unrelated'); fs.symlinkSync(dir + '/unrelated', dir + '/runtime');
  assert.throws(() => adapter.writeOverride(UNITS.app, 'verified-a'));
  assert.deepEqual(fs.readdirSync(dir + '/unrelated'), []);
});

test('a linked runtime file is rejected even if its contents match previous evidence', t => {
  const { dir, adapter } = fixture(t);
  adapter.writeOverride(UNITS.app, 'verified-a');
  const old = fs.readFileSync(adapter.override());
  fs.writeFileSync(dir + '/outside.conf', old); fs.unlinkSync(adapter.override());
  fs.symlinkSync(dir + '/outside.conf', adapter.override());
  assert.throws(() => adapter.writeOverride(UNITS.app, 'verified-b'));
  assert.equal(fs.lstatSync(adapter.override()).isSymbolicLink(), true);
  assert.deepEqual(fs.readFileSync(dir + '/outside.conf'), old);
});
