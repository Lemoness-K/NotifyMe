import { expect, it, vi } from 'vitest';
import { NativeAuthState, nativeAuthRef, type NativeAuthSnapshot, type NativeAuthStatus } from '../../src/web/native-auth-state.js';
const stamp = (revision: number, active = true): NativeAuthSnapshot => ({ epoch: 'native-process', generation: String(revision), revision: String(revision), active });
function fixture() {
  let status: NativeAuthStatus = { auth: stamp(1), signedIn: true, restoreAllowed: true };
  let notify: ((event: { auth: NativeAuthSnapshot }) => void) | undefined;
  const remove = vi.fn(async () => {});
  const port = { status: vi.fn(async () => status), addListener: vi.fn(async (_event: 'authChanged', callback: typeof notify): Promise<{ remove(): Promise<void> }> => {
    notify = callback; return { remove };
  }) };
  return { state: new NativeAuthState(port), port, remove, change: (auth: NativeAuthSnapshot) => { status = { auth, signedIn: auth.active, restoreAllowed: auth.active }; notify?.({ auth }); } };
}
it('registers the native listener before requesting the initial signed-in snapshot', async () => {
  const { state, port } = fixture(); await state.prepare();
  expect(port.addListener).toHaveBeenCalledTimes(1);
  expect(port.addListener.mock.invocationCallOrder[0]).toBeLessThan(port.status.mock.invocationCallOrder[0]!);
});
it('does not roll back an event received while the initial status response was delayed', async () => {
  const { state, port, change } = fixture();
  let resolve!: (value: NativeAuthStatus) => void;
  port.status.mockImplementationOnce(() => new Promise(yes => { resolve = yes; }));
  const pending = state.prepare(); await vi.waitFor(() => expect(port.status).toHaveBeenCalled());
  change(stamp(2, false)); resolve({ auth: stamp(1), signedIn: true, restoreAllowed: true }); await pending;
  expect(state.current(nativeAuthRef(stamp(1)))).toBe(false);
});
it('invalidates a captured identity on a native generation change and ignores delayed older events', async () => {
  const { state, change } = fixture(); await state.prepare();
  const changed = vi.fn(); const stop = state.watch(changed);
  change(stamp(3, false)); change(stamp(1));
  expect(state.current(nativeAuthRef(stamp(1)))).toBe(false);
  expect(changed).toHaveBeenCalled(); stop();
});
it('rechecks native status before consuming a bridge result and rejects the old reference', async () => {
  const { state, port } = fixture(); await state.prepare();
  port.status.mockResolvedValueOnce({ auth: stamp(2), signedIn: true, restoreAllowed: true });
  await expect(state.verify(nativeAuthRef(stamp(1)))).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
});
it('does not let a delayed verification response restore the old reference after logout', async () => {
  const { state, port, change } = fixture(); await state.prepare();
  let resolve: (value: NativeAuthStatus) => void = () => {};
  port.status.mockImplementationOnce(() => new Promise(yes => { resolve = yes; }));
  const pending = state.verify(nativeAuthRef(stamp(1)));
  await vi.waitFor(() => expect(port.status).toHaveBeenCalledTimes(2));
  change(stamp(2, false)); resolve({ auth: stamp(1), signedIn: true, restoreAllowed: true });
  await expect(pending).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
});
it('does not turn lifecycle active metadata into Firebase and cookie signedIn proof', async () => {
  const { state, port } = fixture(); port.status.mockResolvedValueOnce({ auth: stamp(1), signedIn: false, restoreAllowed: false });
  await state.prepare(); expect(state.current(nativeAuthRef(stamp(1)))).toBe(false);
});
it('releases the native listener when the credential watcher is removed', async () => {
  const { state, remove } = fixture(); await state.prepare(); const stop = state.watch(() => {});
  stop(); await Promise.resolve(); await Promise.resolve();
  expect(remove).toHaveBeenCalledTimes(1);
});
it('rejects missing or malformed native authentication metadata', async () => {
  const { state, port } = fixture(); port.status.mockResolvedValueOnce({ signedIn: true } as NativeAuthStatus);
  await expect(state.prepare()).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
});
it.each([
  { auth: stamp(1), restoreAllowed: true },
  { auth: stamp(1), signedIn: true },
  { auth: stamp(1), signedIn: 'true', restoreAllowed: true },
])('rejects malformed authoritative status during result verification: %j', async invalid => {
  const { state, port } = fixture(); await state.prepare();
  port.status.mockResolvedValueOnce(invalid as unknown as NativeAuthStatus);
  await expect(state.verify(nativeAuthRef(stamp(1)))).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
});
it('does not let a released late registration replace or remove a newer subscription', async () => {
  const { state, port } = fixture();
  const oldRemove = vi.fn(async () => {}), newRemove = vi.fn(async () => {});
  let register!: (value: { remove(): Promise<void> }) => void;
  port.addListener.mockImplementationOnce(() => new Promise(yes => { register = yes; }));
  const old = state.prepare();
  const outcome = old.then(() => 'resolved', () => 'rejected');
  state.release(); await Promise.resolve();
  port.addListener.mockResolvedValueOnce({ remove: newRemove });
  port.status.mockResolvedValueOnce({ auth: stamp(2), signedIn: true, restoreAllowed: true });
  await state.prepare();
  register({ remove: oldRemove });
  expect(await outcome).toBe('rejected');
  expect(oldRemove).toHaveBeenCalledTimes(1);
  expect(newRemove).not.toHaveBeenCalled();
  expect(state.current(nativeAuthRef(stamp(2)))).toBe(true);
});
it('keeps the original preparation error and permits a new subscription when removal fails', async () => {
  const { state, port, remove } = fixture();
  remove.mockRejectedValueOnce(new Error('remove failed'));
  port.status.mockRejectedValueOnce(new Error('status unavailable'));
  await expect(state.prepare()).rejects.toThrow('status unavailable');
  await state.prepare();
  expect(port.addListener).toHaveBeenCalledTimes(2);
  expect(state.current(nativeAuthRef(stamp(1)))).toBe(true);
});
it('preserves the verified identity across its own completion and ignores an older pending status', async () => {
  const { state, port, change } = fixture(); await state.prepare();
  const identity = stamp(1);
  const completed = { ...identity, revision: '2' };
  change(completed);
  expect(state.identityCurrent(identity)).toBe(true);
  expect(state.referenceFor(identity)).toBe(nativeAuthRef(completed));
  port.status.mockResolvedValueOnce({ auth: stamp(1), signedIn: false, restoreAllowed: false });
  await expect(state.verify(nativeAuthRef(completed))).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
  expect(state.identityCurrent(identity)).toBe(true);
});
it('invalidates the old mirror when authoritative native status rejects its reference before an event arrives', async () => {
  const { state, port } = fixture(); await state.prepare();
  const changed = vi.fn(); const stop = state.watch(changed);
  port.status.mockRejectedValueOnce({ code: 'AUTH_ATTEMPT_ENDED', data: { status: 409 } });
  await expect(state.verify(nativeAuthRef(stamp(1)))).rejects.toMatchObject({ code: 'AUTH_ATTEMPT_ENDED' });
  expect(state.current(nativeAuthRef(stamp(1)))).toBe(false);
  state.mergeStatus({ auth: stamp(1), signedIn: true, restoreAllowed: true });
  expect(state.current(nativeAuthRef(stamp(1)))).toBe(false);
  stop();
});
