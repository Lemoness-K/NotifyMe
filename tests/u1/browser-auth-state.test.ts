import { expect, it, vi } from 'vitest';
import { BrowserAuthState, journalKey, logoutPrefix, type AuthStorage, type AuthLocks } from '../../src/web/browser-auth-state.js';
function fixture() {
  const values = new Map<string, string>();
  const storage: AuthStorage = { get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
  let tail = Promise.resolve();
  const locks: AuthLocks = { request: (_name, callback) => {
    const next = tail.then(callback); tail = next.then(() => {}, () => {}); return next;
  } };
  return { values, storage, locks, a: new BrowserAuthState(storage, locks), b: new BrowserAuthState(storage, locks) };
}
it('serializes the whole login pipeline across two actors', async () => {
  const { a, b, storage } = fixture();
  const first = await a.begin('LOGIN');
  let entered = false;
  const second = b.begin('LOGIN').then(value => { entered = true; return value; });
  await Promise.resolve(); await Promise.resolve();
  expect(entered).toBe(false);
  expect(storage.getItem(journalKey)).not.toBeNull();
  first.finish();
  (await second).finish();
  expect(storage.getItem(journalKey)).toBeNull();
});
it('keeps a secret-free settled journal while waiting for user input between requests', async () => {
  const { a, storage } = fixture();
  const operation = await a.begin('LOGIN');
  await operation.effect(async headers => { headers(); return 'credential-secret'; });
  expect(JSON.parse(storage.getItem(journalKey)!)).toMatchObject({ version: 1, kind: 'LOGIN', phase: 'SETTLED' });
  expect(storage.getItem(journalKey)).not.toContain('credential-secret');
  operation.finish();
});
it('retains uncertain headers-lost operations after failure and lock reacquisition', async () => {
  const { a, b, storage } = fixture();
  const operation = await a.begin('LOGIN');
  await expect(operation.effect(async () => { throw new Error('network'); })).rejects.toThrow('network');
  operation.finish();
  expect(JSON.parse(storage.getItem(journalKey)!)).toMatchObject({ phase: 'UNSETTLED' });
  await expect(b.begin('LOGIN')).rejects.toMatchObject({ code: 'AUTH_MUTATION_UNCERTAIN' });
});
it('settles cookie headers before a body parsing failure', async () => {
  const { a, b, storage } = fixture();
  const operation = await a.begin('LOGIN');
  await expect(operation.effect(async headers => { headers(); throw new SyntaxError('body'); })).rejects.toThrow('body');
  operation.finish();
  expect(storage.getItem(journalKey)).toBeNull();
  (await b.begin('LOGIN')).finish();
});
it.each(['SETTLED', 'UNSETTLED', undefined])('recovers an abandoned operation only with explicit settled evidence: %s', async phase => {
  const { a, storage } = fixture();
  storage.setItem(journalKey, JSON.stringify({ version: 1, operationId: 'previous', kind: 'LOGIN', phase }));
  if (phase === 'SETTLED') (await a.begin('LOGIN')).finish();
  else await expect(a.begin('LOGIN')).rejects.toMatchObject({ code: 'AUTH_MUTATION_UNCERTAIN' });
});
it('does not recover a lost owner from elapsed time or a successful profile read', async () => {
  const { a, storage } = fixture();
  storage.setItem(journalKey, JSON.stringify({ version: 1, operationId: 'old', kind: 'LOGIN', phase: 'UNSETTLED', time: 1 }));
  await expect(a.begin('LOGOUT')).rejects.toMatchObject({ code: 'AUTH_MUTATION_UNCERTAIN' });
});
it('does not execute a delayed provider callback after its operation finished', async () => {
  const { a } = fixture();
  const operation = await a.begin('LOGIN');
  operation.finish();
  const send = vi.fn(async headers => { headers(); });
  await expect(operation.effect(send)).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
  expect(send).not.toHaveBeenCalled();
});
it('clears only captured logout keys and preserves a newly appended logout', () => {
  const { a, b, values } = fixture();
  a.markLogout();
  const captured = a.logoutKeys();
  b.markLogout();
  expect(a.completeLogin(captured)).toBe(false);
  expect(a.logoutKeys()).toHaveLength(1);
  expect([...values.keys()].every(key => key.startsWith(logoutPrefix))).toBe(true);
});
it('fails closed when locks or durable storage are unavailable', async () => {
  const { storage, locks } = fixture();
  await expect(new BrowserAuthState(storage, undefined).begin('LOGIN')).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  const broken = { ...storage, setItem: () => { throw new Error('quota'); } };
  await expect(new BrowserAuthState(broken, locks).begin('LOGIN')).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
});
it('does not start a second effect after a first effect lost its headers', async () => {
  const { a } = fixture();
  const operation = await a.begin('LOGIN');
  await expect(operation.effect(async () => { throw new Error('network'); })).rejects.toThrow('network');
  const send = vi.fn(async headers => { headers(); });
  await expect(operation.effect(send)).rejects.toMatchObject({ code: 'AUTH_MUTATION_UNCERTAIN' });
  expect(send).not.toHaveBeenCalled();
  operation.finish();
});
it('stops delayed provider work when a different actor appends a logout key', async () => {
  const { a, b } = fixture();
  const operation = await a.begin('LOGIN');
  b.markLogout();
  const send = vi.fn(async headers => { headers(); });
  await expect(operation.effect(send)).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
  expect(send).not.toHaveBeenCalled();
  operation.finish();
});
it('checks a queued deletion owner before replacing a newer settled journal', async () => {
  const { a, b, storage } = fixture();
  const owner = await a.begin('LOGIN');
  const value = storage.getItem(journalKey);
  let current = true;
  const send = vi.fn(async () => {});
  const pending = b.clearProvider(send, () => { if (!current) throw new Error('superseded'); });
  const rejected = expect(pending).rejects.toThrow('superseded');
  current = false;
  owner.finish();
  // Model the next actor's settled record before the queued callback runs.
  storage.setItem(journalKey, value!);
  await rejected;
  expect(send).not.toHaveBeenCalled();
  expect(storage.getItem(journalKey)).toBe(value);
});
