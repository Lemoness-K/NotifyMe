// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { App } from '../../src/web/App.js';
import { ApiError, type LoginCredential } from '../../src/web/client.js';
import { browserAuthState, journalKey, logoutPrefix } from '../../src/web/browser-auth-state.js';
const mock = vi.hoisted(() => ({ restore: vi.fn(), open: vi.fn(), api: vi.fn(), native: undefined as undefined | Record<string, unknown> }));
vi.mock('../../src/web/device.js', () => ({ androidDevice: () => mock.native }));
vi.mock('../../src/web/client.js', async original => ({ ...await original<typeof import('../../src/web/client.js')>(),
  restoreSession: mock.restore, openSession: mock.open, api: mock.api }));
let root: ReturnType<typeof createRoot>, host: HTMLDivElement;
let credential: LoginCredential;
const deferred = <T,>() => { let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
function nativeTermination(result: { serverConfirmed: boolean; localConfirmed: boolean; scopeCleared: boolean }) {
  const before = { epoch: 'native-logout', generation: '1', revision: '1', active: true };
  const after = { epoch: 'native-logout', generation: '2', revision: '2', active: false };
  return { authSnapshot: async () => ({ auth: before }), status: async () => ({ auth: after, signedIn: false, restoreAllowed: false }),
    addListener: async () => ({ remove: async () => {} }), endSession: vi.fn(async () => ({ ...result, auth: after })),
    clearSession: vi.fn(async () => ({ auth: after, signedIn: false, restoreAllowed: false })) };
}
const render = () => act(async () => root.render(<MemoryRouter><App /></MemoryRouter>));
async function click(label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(x => x.textContent === label);
  expect(button).toBeDefined(); await act(async () => button!.click());
}
beforeEach(() => {
  mock.native = undefined;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear(); sessionStorage.clear();
  vi.stubGlobal('navigator', { language: 'ko-KR', locks: { request: async (_: string, action: () => Promise<unknown>) => action() } });
  credential = { token: vi.fn(async () => 'bearer'), signOut: vi.fn(async () => {}) };
  mock.restore.mockReset().mockImplementation(async () => credential);
  mock.open.mockReset().mockImplementation(async () => credential);
  mock.api.mockReset().mockImplementation(async (path: string) => {
    if (path === '/client-config') return { mode: 'google', googleClientId: 'test', firebaseConfig: {} };
    if (path === '/me') return { userId: 'one', householdId: 'home' };
    if (path === '/me/settings') return { revision: 1 };
    return { items: [{ reminderId: 'task', title: '보호 업무', trigger: {} }] };
  });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });
it('waits for both stored provider state and current server verification before showing work', async () => {
  const provider = deferred<LoginCredential>(); const me = deferred<{ userId: string; householdId: string }>();
  mock.restore.mockReturnValue(provider.promise);
  const original = mock.api.getMockImplementation()!;
  mock.api.mockImplementation((path: string) => path === '/me' ? me.promise : original(path));
  await render();
  expect(mock.restore).toHaveBeenCalledTimes(1);
  expect(host.textContent).not.toContain('보호 업무');
  expect(host.querySelector('[role=status]')?.textContent).toContain('로그인');
  await act(async () => provider.resolve(credential));
  expect(host.textContent).not.toContain('보호 업무');
  await act(async () => me.resolve({ userId: 'one', householdId: 'home' }));
  expect(host.textContent).toContain('보호 업무');
  expect(mock.open).not.toHaveBeenCalled();
  expect(mock.api.mock.calls.some(([path]) => path === '/sessions' || path === '/setup/confirm')).toBe(false);
});
it('offers one explicit retry after a transient restore failure without deleting credentials', async () => {
  mock.restore.mockRejectedValueOnce(new ApiError('AUTH_PROVIDER_UNAVAILABLE', undefined, 503));
  await render();
  expect(host.textContent).not.toContain('보호 업무');
  expect(host.textContent).toContain('다시 시도');
  expect(credential.signOut).not.toHaveBeenCalled();
  await click('다시 시도');
  expect(mock.restore).toHaveBeenCalledTimes(2);
  expect(host.textContent).toContain('보호 업무');
});
it('requires fresh login after definitive server rejection', async () => {
  mock.restore.mockRejectedValueOnce(new ApiError('UNAUTHENTICATED', undefined, 401));
  await render();
  expect(host.textContent).toContain('다시 로그인');
  expect(host.textContent).not.toContain('보호 업무');
});
it('closes work immediately and reports unconfirmed server logout while still deleting provider state', async () => {
  await render();
  const response = deferred<unknown>();
  mock.api.mockImplementationOnce(() => response.promise);
  await click('로그아웃');
  expect(host.textContent).not.toContain('보호 업무');
  expect(Object.keys(localStorage).some(key => key.startsWith(logoutPrefix))).toBe(true);
  await act(async () => response.reject(new ApiError('UNAVAILABLE', undefined, 503)));
  expect(credential.signOut).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('서버');
  expect(host.textContent).toContain('확인하지 못');
});
it('does not claim completion when barrier, provider deletion and server logout all fail', async () => {
  await render();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  credential.signOut = vi.fn(async () => { throw new Error('storage'); });
  mock.api.mockRejectedValueOnce(new ApiError('UNAVAILABLE', undefined, 503));
  await click('로그아웃');
  expect(host.textContent).not.toContain('보호 업무');
  expect(host.textContent).toContain('완료하지 못');
});
it('prioritizes logout over a late restoring profile response', async () => {
  const me = deferred<unknown>();
  const original = mock.api.getMockImplementation()!;
  mock.api.mockImplementation((path: string) => path === '/me' ? me.promise : original(path));
  await render(); await click('로그아웃');
  await act(async () => me.resolve({ userId: 'old', householdId: 'home' }));
  expect(host.textContent).not.toContain('보호 업무');
});
it('does not let an old rejection clear a new explicit login', async () => {
  const old = deferred<LoginCredential>();
  mock.restore.mockReturnValueOnce(old.promise);
  await render(); await click('로그아웃'); await click('Google 로그인 시작');
  expect(host.textContent).toContain('보호 업무');
  await act(async () => old.reject(new ApiError('UNAUTHENTICATED', undefined, 401)));
  expect(host.textContent).toContain('보호 업무');
});
it('closes old work on a cross-tab logout without restoring from its stale credentials', async () => {
  await render();
  await act(async () => {
    localStorage.setItem(logoutPrefix + 'other', '1');
    window.dispatchEvent(new StorageEvent('storage', { key: logoutPrefix + 'other' }));
  });
  expect(host.textContent).not.toContain('보호 업무');
  expect(mock.restore).toHaveBeenCalledTimes(1);
});
it('releases a discarded setup lease when another tab logs out', async () => {
  mock.restore.mockResolvedValueOnce(undefined);
  const finish = vi.fn();
  credential.setup = { displayAccount: 'owner@example.test', expiresAt: '2032-01-01T00:10:00Z' };
  credential.mutation = { effect: send => send(() => {}), cleanup: send => send(), finish };
  await render(); await click('Google 로그인 시작');
  expect(host.textContent).toContain('owner@example.test');
  await act(async () => {
    localStorage.setItem(logoutPrefix + 'other', '1');
    window.dispatchEvent(new StorageEvent('storage', { key: logoutPrefix + 'other' }));
  });
  expect(finish).toHaveBeenCalledTimes(1);
  expect(host.textContent).not.toContain('owner@example.test');
});
it('releases a credential returned after unmount without signing out a newer identity', async () => {
  mock.restore.mockResolvedValueOnce(undefined);
  const pending = deferred<LoginCredential>(); mock.open.mockReturnValueOnce(pending.promise);
  const finish = vi.fn();
  credential.mutation = { effect: send => send(() => {}), cleanup: send => send(), finish };
  await render(); await click('Google 로그인 시작');
  await act(async () => root.unmount());
  root = createRoot(host);
  await act(async () => pending.resolve(credential));
  expect(finish).toHaveBeenCalledTimes(1);
  expect(credential.signOut).not.toHaveBeenCalled();
});
it('stops the logout spinner after its UI budget while retaining unconfirmed work', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  await render();
  mock.api.mockReturnValueOnce(new Promise(() => {}));
  await click('로그아웃');
  await act(async () => vi.advanceTimersByTimeAsync(15_000));
  expect(host.textContent).not.toContain('처리 중');
  expect(host.textContent).toContain('서버');
  expect(host.textContent).toContain('확인하지 못');
});
it('persists native logout intent even before a restoring credential has returned', async () => {
  const pending = deferred<LoginCredential>(); mock.restore.mockReturnValueOnce(pending.promise);
  const native = nativeTermination({ serverConfirmed: false, localConfirmed: true, scopeCleared: false });
  const { endSession, clearSession } = native; mock.native = native;
  await render(); await click('로그아웃');
  expect(endSession).toHaveBeenCalledTimes(1);
  expect(clearSession).not.toHaveBeenCalled();
  expect(host.textContent).toContain('서버');
  await act(async () => pending.resolve(credential));
  expect(host.textContent).not.toContain('보호 업무');
});
it('still attempts provider deletion after a never-resolving logout token reaches its budget', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  await render();
  credential.token = vi.fn(() => new Promise<string | undefined>(() => {}));
  await click('로그아웃');
  await act(async () => vi.advanceTimersByTimeAsync(15_000));
  expect(credential.signOut).toHaveBeenCalledTimes(1);
  expect(host.textContent).not.toContain('보호 업무');
});
it('ignores a delayed old journal removal while a newer manual operation owns the stored journal', async () => {
  mock.restore.mockResolvedValueOnce(undefined);
  const pending = deferred<LoginCredential>(); mock.open.mockReturnValueOnce(pending.promise);
  await render(); await click('Google 로그인 시작');
  await act(async () => {
    localStorage.setItem(journalKey, JSON.stringify({ version: 1, operationId: 'current', kind: 'LOGIN', phase: 'SETTLED' }));
    window.dispatchEvent(new StorageEvent('storage', { key: journalKey, newValue: null }));
  });
  await act(async () => pending.resolve(credential));
  expect(host.textContent).toContain('보호 업무');
  expect(mock.restore).toHaveBeenCalledTimes(1);
});
it('reports partial native scope cleanup separately from confirmed authentication termination', async () => {
  const pending = deferred<LoginCredential>(); mock.restore.mockReturnValueOnce(pending.promise);
  mock.native = nativeTermination({ serverConfirmed: true, localConfirmed: true, scopeCleared: false });
  await render(); await click('로그아웃');
  expect(host.textContent).toContain('기기 자료');
  expect(host.textContent).not.toContain('로그아웃을 완료하지 못');
});
it('does not describe native authentication as ended when every persistent termination means failed', async () => {
  mock.restore.mockReturnValueOnce(new Promise(() => {}));
  mock.native = nativeTermination({ serverConfirmed: false, localConfirmed: false, scopeCleared: false });
  await render(); await click('로그아웃');
  expect(host.textContent).toContain('로그아웃을 완료하지 못');
  expect(host.textContent).not.toContain('이 기기의 로그인은 종료');
});
async function newActorChangedAuthentication() {
  await act(async () => {
    const value = JSON.stringify({ version: 1, operationId: 'new-actor', kind: 'LOGIN', phase: 'SETTLED' });
    localStorage.setItem(journalKey, value);
    window.dispatchEvent(new StorageEvent('storage', { key: journalKey, newValue: value }));
  });
}
it('does not let an old logout use credentials after its token wait was superseded', async () => {
  await render();
  const token = deferred<string>(); credential.token = () => token.promise;
  await click('로그아웃'); await newActorChangedAuthentication();
  await act(async () => token.resolve('old-bearer'));
  expect(mock.api.mock.calls.some(([path]) => path === '/sessions/current')).toBe(false);
  expect(credential.signOut).not.toHaveBeenCalled();
});
it('rechecks a waiting logout after it acquires the mutation lock', async () => {
  await render();
  const held = deferred<void>();
  vi.stubGlobal('navigator', { language: 'ko-KR', locks: { request: async (_: string, action: () => Promise<unknown>) => { await held.promise; return action(); } } });
  await click('로그아웃'); await newActorChangedAuthentication();
  await act(async () => held.resolve());
  expect(mock.api.mock.calls.some(([path]) => path === '/sessions/current')).toBe(false);
  expect(credential.signOut).not.toHaveBeenCalled();
});
it('does not execute queued fallback provider deletion after a newer authentication event', async () => {
  await render();
  const held = deferred<void>();
  vi.stubGlobal('navigator', { language: 'ko-KR', locks: { request: async (_: string, action: () => Promise<unknown>) => { await held.promise; return action(); } } });
  const rawDelete = vi.fn(async () => {});
  credential.clear = rawDelete;
  credential.signOut = vi.fn(() => browserAuthState().clearProvider(rawDelete));
  credential.token = async () => { throw new ApiError('AUTH_PROVIDER_UNAVAILABLE'); };
  await click('로그아웃'); await newActorChangedAuthentication();
  await act(async () => held.resolve());
  expect(rawDelete).not.toHaveBeenCalled();
});
it.each(['confirm', 'cancel'])('does not send late setup %s after its lease ended during token preparation', async action => {
  mock.restore.mockResolvedValueOnce(undefined);
  let held = true;
  const finish = vi.fn(() => { held = false; });
  Object.defineProperty(credential, 'mutation', { get: () => held ? { effect: (send: (headers: () => void) => Promise<unknown>) => send(() => {}), cleanup: (send: () => Promise<unknown>) => send(), finish } : undefined });
  credential.setup = { displayAccount: 'setup@example.test', expiresAt: '2032-01-01T00:10:00Z' };
  const token = deferred<string>(); credential.token = () => token.promise;
  const fetcher = vi.fn(async () => new Response('{}')); vi.stubGlobal('fetch', fetcher);
  await render(); await click('Google 로그인 시작');
  await act(async () => (host.querySelector(`[data-testid=setup-${action}]`) as HTMLButtonElement).click());
  await act(async () => {
    localStorage.setItem(logoutPrefix + 'new', '1');
    window.dispatchEvent(new StorageEvent('storage', { key: logoutPrefix + 'new' }));
  });
  await act(async () => token.resolve('old'));
  expect(fetcher).not.toHaveBeenCalled();
  expect(credential.signOut).not.toHaveBeenCalled();
  expect(host.textContent).not.toContain('보호 업무');
});
it.each([false, true])('does not activate a changed identity after the profile await (restore=%s)', async restore => {
  if (!restore) mock.restore.mockResolvedValueOnce(undefined);
  let current = true; credential.isCurrent = () => current;
  const profile = deferred<unknown>();
  const original = mock.api.getMockImplementation()!;
  mock.api.mockImplementation((path: string) => path === '/me' ? profile.promise : original(path));
  await render(); if (!restore) await click('Google 로그인 시작');
  current = false;
  await act(async () => profile.resolve({ userId: 'old', householdId: 'home' }));
  expect(host.textContent).not.toContain('보호 업무');
  expect(credential.signOut).not.toHaveBeenCalled();
});
it('observes identity changes during profile verification and discards a late rejection', async () => {
  let current = true, notify: (() => void) | undefined;
  credential.isCurrent = () => current;
  credential.watch = callback => { notify = callback; return () => {}; };
  const profile = deferred<unknown>();
  mock.api.mockImplementation((path: string) => path === '/client-config' ? Promise.resolve({ mode: 'google', googleClientId: 'test', firebaseConfig: {} }) : profile.promise);
  await render();
  expect(notify).toBeDefined();
  current = false; await act(async () => notify?.());
  await act(async () => profile.reject(new ApiError('UNAUTHENTICATED', undefined, 401)));
  expect(host.textContent).not.toContain('보호 업무');
  expect(credential.signOut).not.toHaveBeenCalled();
});
it('retries only profile verification after logout and a newly issued manual session receives 503', async () => {
  await render(); await click('로그아웃');
  const old = [...Array(localStorage.length)].map((_, i) => localStorage.key(i)!).filter(key => key.startsWith(logoutPrefix));
  const next: LoginCredential = { token: vi.fn(async () => 'new'), signOut: vi.fn(),
    complete: vi.fn(() => browserAuthState().completeLogin(old)) };
  mock.open.mockResolvedValueOnce(next);
  const original = mock.api.getMockImplementation()!;
  let profiles = 0;
  mock.api.mockImplementation((path: string) => path === '/me' && profiles++ === 0 ? Promise.reject(new ApiError('UNAVAILABLE', undefined, 503)) : original(path));
  await click('Google 로그인 시작');
  expect(next.signOut).not.toHaveBeenCalled();
  expect(browserAuthState().logoutKeys()).toEqual(old);
  expect(host.textContent).not.toContain('보호 업무');
  await click('다시 시도');
  expect(mock.open).toHaveBeenCalledTimes(1);
  expect(mock.restore).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('보호 업무');
  expect(browserAuthState().logoutKeys()).toEqual([]);
});
it('does not reset a newer setup submission when an old token wait finally finishes', async () => {
  mock.restore.mockResolvedValueOnce(undefined);
  credential.setup = { displayAccount: 'old@example.test', expiresAt: '2032-01-01T00:10:00Z' };
  const old = deferred<string>(); credential.token = () => old.promise;
  await render(); await click('Google 로그인 시작');
  await act(async () => (host.querySelector('[data-testid=setup-confirm]') as HTMLButtonElement).click());
  mock.restore.mockResolvedValueOnce(undefined);
  await newActorChangedAuthentication();
  const next = deferred<string>();
  mock.open.mockResolvedValueOnce({ token: () => next.promise, signOut: vi.fn(), setup: { displayAccount: 'new@example.test', expiresAt: '2032-01-01T00:10:00Z' } });
  await click('Google 로그인 시작');
  await act(async () => (host.querySelector('[data-testid=setup-confirm]') as HTMLButtonElement).click());
  await act(async () => old.resolve('old-token'));
  expect(host.textContent).toContain('new@example.test');
  expect((host.querySelector('[data-testid=setup-confirm]') as HTMLButtonElement).disabled).toBe(true);
});
it('releases retained manual ownership and attempts SDK deletion when a pending-profile login is cancelled', async () => {
  const originalApi = mock.api.getMockImplementation()!;
  mock.api.mockImplementation((path: string, _token?: string, _init?: RequestInit, _key?: string, headers?: () => void) => { headers?.(); return originalApi(path); });
  await render(); await click('로그아웃');
  let tail = Promise.resolve();
  vi.stubGlobal('navigator', { language: 'ko-KR', locks: { request: (_: string, action: () => Promise<void>) => { const next = tail.then(action); tail = next.catch(() => {}); return next; } } });
  const mutation = await browserAuthState().begin('LOGIN');
  const rawDelete = vi.fn(async () => {});
  const next: LoginCredential = { mutation, token: (operation = mutation) => operation.effect(async settled => { settled(); return 'new'; }), clear: rawDelete,
    signOut: () => browserAuthState().clearProvider(rawDelete), release: () => mutation.finish() };
  mock.open.mockResolvedValueOnce(next);
  const original = mock.api.getMockImplementation()!;
  mock.api.mockImplementation((path: string) => path === '/me' ? Promise.reject(new ApiError('UNAVAILABLE', undefined, 503)) : original(path));
  await click('Google 로그인 시작'); await click('로그아웃');
  expect(rawDelete).toHaveBeenCalledTimes(1);
  expect(host.textContent).not.toContain('보호 업무');
});
it.each([true, false])('handles the SDK initial watch callback before profile verification (current=%s)', async valid => {
  let current = true;
  credential.isCurrent = () => current;
  credential.watch = callback => { current = valid; callback(); return () => {}; };
  await render();
  expect(host.textContent.includes('보호 업무')).toBe(valid);
  if (!valid) expect(mock.api.mock.calls.some(([path]) => path === '/me')).toBe(false);
  expect(credential.signOut).not.toHaveBeenCalled();
});
