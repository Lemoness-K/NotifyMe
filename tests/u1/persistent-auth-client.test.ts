import { afterEach, expect, it, vi } from 'vitest';
import { PersistentAuthClient, type ProviderPort, type ProviderUser } from '../../src/web/persistent-auth-client.js';
import { api, ApiError, restoreSession } from '../../src/web/client.js';
import type { AuthMutation } from '../../src/web/browser-auth-state.js';
import type { NativeAuthSnapshot, NativeAuthStatus } from '../../src/web/native-auth-state.js';
const mutation: AuthMutation = { effect: async send => send(() => {}), cleanup: send => send(), finish: () => {} };
const native = vi.hoisted(() => ({ value: undefined as undefined | {
  status(): Promise<NativeAuthStatus>; clearSession(): Promise<NativeAuthStatus>;
  addListener(event: 'authChanged', callback: (event: { auth: NativeAuthSnapshot }) => void): Promise<{ remove(): Promise<void> }>;
  request(options: unknown): Promise<{ status: number; body: unknown }>;
} }));
vi.mock('../../src/web/device.js', () => ({ androidDevice: () => native.value }));
function fixture() {
  const user = { getIdToken: vi.fn(async () => 'captured-token') };
  let current: ProviderUser | null = user;
  const port: ProviderPort = { setLocal: vi.fn(async () => {}), ready: vi.fn(async () => {}), current: () => current,
    signIn: vi.fn(async () => current!), signOut: vi.fn(async () => { current = null; }), subscribe: () => () => {} };
  return { user, port, change: (value: ProviderUser | null) => { current = value; }, client: new PersistentAuthClient(port) };
}
afterEach(() => { vi.unstubAllGlobals(); native.value = undefined; });
it('waits for initial provider readiness and configures LOCAL only once', async () => {
  const { client, port } = fixture();
  let ready!: () => void;
  port.ready = vi.fn(() => new Promise<void>(resolve => { ready = resolve; }));
  let finished = false;
  const pending = client.prepare(mutation).then(() => { finished = true; });
  await Promise.resolve(); await Promise.resolve();
  expect(finished).toBe(false);
  await vi.waitFor(() => expect(port.ready).toHaveBeenCalledTimes(1));
  ready(); await pending;
  await client.prepare(mutation);
  expect(port.setLocal).toHaveBeenCalledTimes(1);
  expect(port.ready).toHaveBeenCalledTimes(1);
});
it('returns no credential when the provider has no stored user', async () => {
  const { client, change } = fixture();
  change(null);
  await client.prepare(mutation);
  expect(client.credential()).toBeUndefined();
});
it('does not treat an ambiguous persistence failure as successful long-term storage', async () => {
  const { client, port } = fixture();
  port.setLocal = vi.fn(async () => { throw { code: 'auth/web-storage-unsupported' }; });
  await expect(client.prepare(mutation)).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  expect(port.ready).not.toHaveBeenCalled();
});
it('uses only the captured user and rejects identity changes before and after a token await', async () => {
  const { client, user, change } = fixture();
  const credential = client.credential()!;
  expect(await credential.token()).toBe('captured-token');
  let release!: (value: string) => void;
  user.getIdToken.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const pending = credential.token();
  change({ getIdToken: async () => 'new-token' });
  release('old-token');
  await expect(pending).rejects.toMatchObject({ status: 401 });
  await expect(credential.token()).rejects.toMatchObject({ status: 401 });
});
it.each(['auth/user-token-expired', 'auth/user-disabled', 'auth/invalid-user-token'])('maps definitive provider failure %s to reauthentication', async code => {
  const { client, user } = fixture();
  user.getIdToken.mockRejectedValueOnce({ code });
  await expect(client.credential()!.token()).rejects.toMatchObject({ status: 401 });
});
it('preserves credentials after provider network failure and does not sign out a newer user', async () => {
  const { client, user, port, change } = fixture();
  const credential = client.credential()!;
  user.getIdToken.mockRejectedValueOnce({ code: 'auth/network-request-failed' });
  await expect(credential.token()).rejects.toMatchObject({ code: 'AUTH_PROVIDER_UNAVAILABLE' });
  expect(port.signOut).not.toHaveBeenCalled();
  change({ getIdToken: async () => 'new' });
  await credential.signOut();
  expect(port.signOut).not.toHaveBeenCalled();
});
it('does not let an old logout clear a newer manual login that reused the same SDK user object', async () => {
  const { client, port } = fixture();
  const previous = client.credential()!;
  await client.signIn('new-proof', mutation);
  await previous.signOut();
  expect(port.signOut).not.toHaveBeenCalled();
});
it('reports a blocked SDK store while still attempting deletion of its captured current user', async () => {
  const { client, port } = fixture();
  const credential = client.credential()!;
  port.usable = () => false;
  expect(credential.isCurrent?.()).toBe(false);
  await expect(credential.token()).rejects.toMatchObject({ code: 'AUTH_STORAGE_BLOCKED' });
  await credential.signOut(mutation);
  expect(port.signOut).toHaveBeenCalledTimes(1);
});
it('invalidates the captured identity before a blocked storage-event queue updates the SDK user object', async () => {
  const { client, port } = fixture();
  let version = 0; port.identityVersion = () => version;
  const credential = client.credential()!;
  version++;
  expect(credential.isCurrent?.()).toBe(false);
  await expect(credential.token()).rejects.toMatchObject({ status: 401 });
  await credential.signOut();
  expect(port.signOut).not.toHaveBeenCalled();
});
it.each(['/sessions/challenges', '/sessions', '/setup/confirm', '/setup/candidate', '/sessions/current'])(
  'observes cookie headers before parsing a damaged body at %s', async path => {
    const headers = vi.fn();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{bad', { status: 200 })));
    await expect(api(path, undefined, { method: path.endsWith('candidate') || path.endsWith('current') ? 'DELETE' : 'POST' }, undefined, headers)).rejects.toThrow();
    expect(headers).toHaveBeenCalledTimes(1);
  });
it('observes HTTP error headers, while network failure provides no completion evidence', async () => {
  const headers = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('{bad', { status: 503 })).mockRejectedValueOnce(new Error('network')));
  await expect(api('/sessions', undefined, { method: 'POST' }, undefined, headers)).rejects.toMatchObject({ status: 503 });
  await expect(api('/sessions', undefined, { method: 'POST' }, undefined, headers)).rejects.toThrow('network');
  expect(headers).toHaveBeenCalledTimes(1);
});
it.each(['AUTH_STORAGE_BLOCKED', 'AUTH_PROVIDER_UNAVAILABLE'])('normalizes native restore failure %s without exposing its raw exception', async code => {
  native.value = { status: async () => { throw { code: 'DEVICE_UNAVAILABLE', data: { status: 503, body: { code } } }; },
    clearSession: async () => ({ auth: { epoch: 'native', generation: '1', revision: '1', active: false }, signedIn: false, restoreAllowed: false }),
    addListener: async () => ({ remove: async () => {} }), request: async () => ({ status: 200, body: {} }) };
  const attempt = { generation: 1, deadline: Date.now() + 15_000, remaining: () => 15_000, current: () => true, signal: new AbortController().signal };
  const failure = await restoreSession({ mode: 'android' }, attempt).catch(error => error);
  expect(failure).toBeInstanceOf(ApiError);
  expect(failure).toMatchObject({ code, status: 503 });
});
it('keeps native credentials out of the bridge while passing the remaining restoration budget', async () => {
  const auth = { epoch: 'native', generation: '1', revision: '1', active: true };
  const request = vi.fn(async (_options: unknown) => ({ status: 200, body: { userId: 'native' }, auth, authRef: 'native:1', generation: '1' }));
  native.value = { status: async () => ({ signedIn: true, auth, restoreAllowed: true }),
    clearSession: async () => ({ auth: { ...auth, active: false }, signedIn: false, restoreAllowed: false }),
    addListener: async () => ({ remove: async () => {} }), request };
  const attempt = { generation: 1, deadline: Date.now() + 6000, remaining: () => 6000, current: () => true, signal: new AbortController().signal };
  const credential = await restoreSession({ mode: 'android' }, attempt);
  expect(await credential!.token()).toBeUndefined();
  await api('/me', 'must-not-enter-bridge', { authBudgetMs: attempt.remaining() });
  expect(request.mock.calls[0]?.[0]).toMatchObject({ path: '/me', timeoutMs: 6000 });
  expect(request.mock.calls[0]?.[0]).not.toHaveProperty('token');
  expect(request.mock.calls[0]?.[0]).not.toHaveProperty('cookie');
});
