// @vitest-environment jsdom
// Real installed Firebase implementation; only its network transport is synthetic.
import { afterEach, expect, it, vi } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
// Explicit installed browser entry: Node's firebase/auth export replaces LOCAL with NONE.
import { initializeAuth, browserLocalPersistence, GoogleAuthProvider, signInWithCredential, onAuthStateChanged, type Auth } from '../../node_modules/@firebase/auth/dist/esm/index.js';
import { BrowserAuthState, journalKey, type AuthLocks } from '../../src/web/browser-auth-state.js';
import { SdkPersistenceGate, type SdkPersistence } from '../../src/web/sdk-auth-storage.js';
let app: FirebaseApp | undefined;
afterEach(async () => { if (app) await deleteApp(app); app = undefined; vi.unstubAllGlobals(); localStorage.clear(); });
function token(subject: string, marker: string) {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: subject, user_id: subject, aud: 'synthetic-project', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, marker })}.synthetic`;
}
async function fixture() {
  localStorage.clear();
  let tail = Promise.resolve();
  const locks: AuthLocks = { request: (_key, send) => { const next = tail.then(send); tail = next.then(() => {}, () => {}); return next; } };
  const state = new BrowserAuthState(localStorage, locks), invalidated = vi.fn(), identityChanged = vi.fn();
  const gate = new SdkPersistenceGate(() => state.begin('SDK'), invalidated, identityChanged);
  const Base = browserLocalPersistence as unknown as new () => SdkPersistence;
  let adapter: SdkPersistence;
  class Local {
    readonly type = 'LOCAL';
    constructor() { Object.assign(this, adapter = gate.persistence(new Base())); }
  }
  const first = token('old', 'first'), refreshed = token('old', 'refresh');
  let invalid = false;
  const fetcher = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    expect(JSON.parse(localStorage.getItem(journalKey)!).phase).toBe('UNSETTLED');
    if (url.includes('accounts:signInWithIdp')) return new Response(JSON.stringify({ localId: 'old', idToken: first, refreshToken: 'synthetic-refresh', expiresIn: '3600', providerId: 'google.com' }));
    if (url.includes('accounts:lookup')) return new Response(JSON.stringify({ users: [{ localId: 'old', providerUserInfo: [{ providerId: 'google.com', rawId: 'old' }], emailVerified: false }] }));
    if (url.includes('securetoken.googleapis.com')) return new Response(JSON.stringify(invalid ? { error: { message: 'USER_DISABLED' } } :
      { access_token: refreshed, refresh_token: 'synthetic-refresh-next', expires_in: '3600', user_id: 'old', project_id: 'synthetic-project' }), { status: invalid ? 400 : 200 });
    throw new Error('Unexpected synthetic transport route');
  });
  vi.stubGlobal('fetch', fetcher);
  app = initializeApp({ apiKey: 'synthetic-api-key', authDomain: 'synthetic.test', projectId: 'synthetic-project' }, crypto.randomUUID());
  let auth!: Auth;
  const operation = await state.begin('SDK');
  try {
    await operation.effect(async settled => {
      await gate.permitted(async () => { auth = initializeAuth(app!, { persistence: Local as unknown as typeof browserLocalPersistence }); gate.bind(auth); await auth.authStateReady(); }, operation);
      settled();
    });
  } finally { operation.finish(); }
  const signIn = await state.begin('LOGIN');
  try {
    await signIn.effect(async settled => { await gate.permitted(() => signInWithCredential(auth, GoogleAuthProvider.credential('synthetic-google')), signIn); settled(); });
  } finally { signIn.finish(); }
  return { auth, gate, state, invalidated, identityChanged, fetcher, adapter: adapter!, first, refreshed, invalid: () => { invalid = true; },
    reinitialize: async () => {
      const options = app!.options, name = app!.name;
      await deleteApp(app!);
      app = initializeApp(options, name);
      const restoring = await state.begin('SDK');
      try {
        await restoring.effect(async settled => {
          await gate.permitted(async () => { auth = initializeAuth(app!, { persistence: Local as unknown as typeof browserLocalPersistence }); gate.bind(auth); await auth.authStateReady(); }, restoring);
          settled();
        });
      } finally { restoring.finish(); }
      return auth;
    } };
}
it('initializes and refreshes through actual SDK persistence under the same owned mutation', async () => {
  const { auth, gate, refreshed, fetcher } = await fixture();
  const current = auth.currentUser!;
  expect(await gate.token(() => current.getIdToken(true))).toBe(refreshed);
  const key = Object.keys(localStorage).find(key => key.startsWith('firebase:authUser:'))!;
  expect(JSON.parse(localStorage.getItem(key)!).stsTokenManager.accessToken).toBe(refreshed);
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(localStorage.getItem(journalKey)).toBeNull();
});
it('loads an existing SDK LOCAL user with initialization network and writes inside its preparation lease', async () => {
  const { reinitialize, fetcher } = await fixture();
  const auth = await reinitialize();
  expect(auth.currentUser?.uid).toBe('old');
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(String(fetcher.mock.calls.at(-1)?.[0])).toContain('accounts:lookup');
  expect(localStorage.getItem(journalKey)).toBeNull();
});
it('awaits actual SDK invalid-token automatic deletion and leaves a settled retry boundary', async () => {
  const { auth, gate, state, invalid } = await fixture();
  invalid();
  await expect(gate.token(() => auth.currentUser!.getIdToken(true))).rejects.toMatchObject({ code: 'auth/user-disabled' });
  expect(auth.currentUser).toBeNull();
  expect(Object.keys(localStorage).some(key => key.startsWith('firebase:authUser:'))).toBe(false);
  expect(localStorage.getItem(journalKey)).toBeNull();
  (await state.begin('LOGIN')).finish();
});
it('settles automatic SDK invalidation before identity observers finish the held login executor', async () => {
  const { auth, gate, state, invalid } = await fixture();
  const operation = await state.begin('LOGIN');
  const user = auth.currentUser!;
  const stop = onAuthStateChanged(auth, user => gate.notify(() => { if (!auth.currentUser) operation.finish(); }, user === null));
  invalid();
  try { await expect(gate.token(() => user.getIdToken(true), operation)).rejects.toMatchObject({ code: 'auth/user-disabled' }); }
  finally { stop(); operation.finish(); }
  expect(localStorage.getItem(journalKey)).toBeNull();
  (await state.begin('LOGIN')).finish();
});
it('discards an ownerless queued SDK write after its earlier current-user check', async () => {
  const { auth, invalidated } = await fixture();
  const key = Object.keys(localStorage).find(key => key.startsWith('firebase:authUser:'))!;
  const before = localStorage.getItem(key);
  const internals = auth as Auth & { _persistUserIfCurrent(user: unknown): Promise<void> };
  // The installed SDK checks the user before queuing directlySetCurrentUser; the persistence adapter is the final guard.
  Object.assign(auth.currentUser!, { displayName: 'late background write' });
  await expect(internals._persistUserIfCurrent(auth.currentUser)).rejects.toBeDefined();
  expect(localStorage.getItem(key)).toBe(before);
  expect(invalidated).toHaveBeenCalledTimes(1);
});
it('processes an actual SDK same-value storage event without another token request or persistent write', async () => {
  const { auth, invalidated, fetcher } = await fixture();
  const internals = auth as Auth & { _onStorageEvent(): Promise<void> };
  const before = Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]);
  await internals._onStorageEvent();
  expect(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)])).toEqual(before);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(invalidated).not.toHaveBeenCalled();
});
it('refuses old queued persistence while a newer managed SDK operation owns a lease', async () => {
  const { auth, gate, invalidated } = await fixture();
  const internal = auth as Auth & { queue<T>(send: () => Promise<T>): Promise<T>; _persistUserIfCurrent(user: unknown): Promise<void> };
  let release!: () => void;
  const held = internal.queue(() => new Promise<void>(resolve => { release = resolve; }));
  await Promise.resolve(); await Promise.resolve();
  Object.assign(auth.currentUser!, { displayName: 'old queued write' });
  const old = internal._persistUserIfCurrent(auth.currentUser);
  const rejected = expect(old).rejects.toBeDefined();
  const key = Object.keys(localStorage).find(key => key.startsWith('firebase:authUser:'))!;
  const before = localStorage.getItem(key);
  await gate.token(async () => { release(); await held; await rejected; });
  expect(localStorage.getItem(key)).toBe(before);
  expect(invalidated).toHaveBeenCalled();
});
it('owns actual SDK storage-event token refresh before entering its queue', async () => {
  const { auth, refreshed, fetcher, invalidated } = await fixture();
  const key = Object.keys(localStorage).find(key => key.startsWith('firebase:authUser:'))!;
  const remote = JSON.parse(localStorage.getItem(key)!);
  remote.stsTokenManager.expirationTime = Date.now() - 1;
  const oldValue = localStorage.getItem(key), newValue = JSON.stringify(remote);
  localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue, storageArea: localStorage }));
  await vi.waitFor(() => expect(JSON.parse(localStorage.getItem(key)!).stsTokenManager.accessToken).toBe(refreshed));
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(invalidated).not.toHaveBeenCalled();
  expect(localStorage.getItem(journalKey)).toBeNull();
});
it.each(['other-user', null])('observes external SDK storage identity %s before waiting for an active token lease', async nextUid => {
  const { auth, gate, identityChanged } = await fixture();
  let finish!: () => void;
  const pending = gate.token(() => new Promise<void>(resolve => { finish = resolve; }));
  await vi.waitFor(() => expect(finish).toBeDefined());
  const key = Object.keys(localStorage).find(key => key.startsWith('firebase:authUser:'))!;
  const oldValue = localStorage.getItem(key)!;
  const remote = JSON.parse(oldValue);
  remote.uid = nextUid;
  remote.stsTokenManager.accessToken = token(nextUid ?? 'unused', 'external');
  const newValue = nextUid === null ? null : JSON.stringify(remote);
  if (newValue === null) localStorage.removeItem(key); else localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue, storageArea: localStorage }));
  await vi.waitFor(() => expect(identityChanged).toHaveBeenCalled());
  expect(auth.currentUser?.uid).toBe('old');
  finish(); await pending;
  await vi.waitFor(() => expect(auth.currentUser?.uid ?? null).toBe(nextUid));
});
