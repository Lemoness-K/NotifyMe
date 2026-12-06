import { expect, it, vi } from 'vitest';
import { SdkPersistenceGate, type SdkPersistence } from '../../src/web/sdk-auth-storage.js';
import { BrowserAuthState, journalKey, logoutPrefix, type AuthStorage, type AuthLocks } from '../../src/web/browser-auth-state.js';
function fixture() {
  const values = new Map<string, string>();
  const storage: AuthStorage = { get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
  let tail = Promise.resolve();
  const locks: AuthLocks = { request: (_name, callback) => { const next = tail.then(callback); tail = next.then(() => {}, () => {}); return next; } };
  const state = new BrowserAuthState(storage, locks), invalidated = vi.fn();
  const gate = new SdkPersistenceGate(() => state.begin('SDK'), invalidated);
  let persisted: unknown = { uid: 'old', token: 'old' };
  const base: SdkPersistence = { type: 'LOCAL', _isAvailable: async () => true, _get: async () => persisted,
    _set: vi.fn(async (_key, value) => { persisted = value; }), _remove: vi.fn(async () => { persisted = null; }),
    _addListener: vi.fn(), _removeListener: vi.fn() };
  return { gate, state, invalidated, storage, base, disk: () => persisted, adapter: gate.persistence(base) };
}
it('holds one SDK lease and UNSETTLED around getIdToken refresh persistence', async () => {
  const { gate, adapter, storage, disk } = fixture();
  await gate.token(async () => {
    expect(JSON.parse(storage.getItem(journalKey)!).phase).toBe('UNSETTLED');
    await adapter._set('firebase:authUser', { uid: 'old', token: 'refreshed' });
  });
  expect(disk()).toEqual({ uid: 'old', token: 'refreshed' });
  expect(storage.getItem(journalKey)).toBeNull();
});
it('reuses a held manual-login lease without requesting a reentrant lock', async () => {
  const { gate, state, adapter } = fixture();
  const operation = await state.begin('LOGIN');
  await gate.token(() => adapter._set('firebase:authUser', { uid: 'new' }), operation);
  operation.finish();
});
it('rejects ownerless background changes immediately without replacing a settled journal', async () => {
  const { adapter, invalidated, disk, storage } = fixture();
  await expect(adapter._set('firebase:authUser', { uid: 'stale' })).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  await expect(adapter._remove('firebase:authUser')).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  expect(disk()).toEqual({ uid: 'old', token: 'old' });
  expect(invalidated).toHaveBeenCalled();
  expect(storage.getItem(journalKey)).toBeNull();
});
it('accepts identical cross-tab replication without performing a persistent write', async () => {
  const { adapter, base, invalidated } = fixture();
  await adapter._set('firebase:authUser', { uid: 'old', token: 'old' });
  expect(base._set).not.toHaveBeenCalled();
  expect(invalidated).not.toHaveBeenCalled();
});
it('blocks refresh persistence after a new logout key even while token network work was pending', async () => {
  const { gate, state, adapter, disk } = fixture();
  await expect(gate.token(async () => { state.markLogout(); await adapter._set('firebase:authUser', { uid: 'old', token: 'late' }); })).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
  expect(disk()).toEqual({ uid: 'old', token: 'old' });
  expect(state.logoutKeys()[0]).toContain(logoutPrefix);
});
it('settles an awaited invalid-token automatic signOut and a network-only rejection', async () => {
  const { gate, adapter, storage, disk, state } = fixture();
  await expect(gate.token(async () => { await adapter._remove('firebase:authUser'); throw { code: 'auth/user-disabled' }; })).rejects.toMatchObject({ code: 'auth/user-disabled' });
  expect(disk()).toBeNull(); expect(storage.getItem(journalKey)).toBeNull();
  await expect(gate.token(async () => { throw { code: 'auth/network-request-failed' }; })).rejects.toMatchObject({ code: 'auth/network-request-failed' });
  (await state.begin('LOGIN')).finish();
});
it('retains uncertainty after a persistence write rejects and refuses a subsequent issuance', async () => {
  const { gate, adapter, base, state, storage } = fixture();
  base._set = async () => { throw new Error('disk failed after possible write'); };
  await expect(gate.token(() => adapter._set('firebase:authUser', { uid: 'new' }))).rejects.toBeDefined();
  expect(JSON.parse(storage.getItem(journalKey)!).phase).toBe('UNSETTLED');
  await expect(state.begin('LOGIN')).rejects.toMatchObject({ code: 'AUTH_MUTATION_UNCERTAIN' });
});
it('does not borrow a newly active permit after an ownerless write waited for its stored value', async () => {
  const { gate, adapter, base, disk } = fixture();
  let release!: (value: unknown) => void;
  base._get = () => new Promise(resolve => { release = resolve; });
  const old = adapter._set('firebase:authUser', { uid: 'late' });
  const rejected = expect(old).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  await gate.token(async () => { release({ uid: 'old', token: 'old' }); await rejected; });
  expect(disk()).toEqual({ uid: 'old', token: 'old' });
});
it('does not delay an external identity observation while a token operation is waiting', async () => {
  const { gate } = fixture();
  const changed = vi.fn();
  await gate.token(async () => { gate.notify(changed); expect(changed).toHaveBeenCalledTimes(1); });
});
