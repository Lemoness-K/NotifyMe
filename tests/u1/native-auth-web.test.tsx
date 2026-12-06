// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../src/web/App.js';
import { restoreSession } from '../../src/web/client.js';
import { nativeAuthRef, type NativeAuthSnapshot } from '../../src/web/native-auth-state.js';
const holder = vi.hoisted(() => ({ current: {} as Record<string, ReturnType<typeof vi.fn<(...args: any[]) => any>>> }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android', isPluginAvailable: () => true },
  registerPlugin: () => new Proxy({}, { get: (_target, key) => (...args: unknown[]) => holder.current[String(key)]!(...args) }) }));
const deferred = <T,>() => { let resolve!: (value: T) => void, reject!: (failure: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
let revision = 0;
let auth: NativeAuthSnapshot;
let signedIn: boolean;
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
let events: Set<(event: { auth: NativeAuthSnapshot }) => void>;
let profile: (() => Promise<unknown>) | undefined;
let settings: (() => Promise<unknown>) | undefined;
let pendingIssue: boolean, profileVerified: boolean;
function change(active: boolean) {
  auth = { epoch: 'native-process', generation: String(++revision), revision: String(revision), active };
  signedIn = active;
  for (const event of events) event({ auth: { ...auth } });
}
const status = () => ({ auth: { ...auth }, signedIn, installationId: 'native-device', installationName: 'Synthetic',
  restoreAllowed: signedIn && !pendingIssue, notifications: true, exactAlarms: true, location: false, timeChannel: true, locationChannel: false });
const envelope = (body: unknown, captured = auth) => ({ status: 200, body, auth: { ...captured }, authRef: nativeAuthRef(captured), generation: captured.generation });
function failure(code: string, codeNumber: number, captured = auth) {
  return { code, data: { status: codeNumber, body: { code }, auth: { ...captured }, authRef: nativeAuthRef(captured), generation: captured.generation } };
}
beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  revision += 10; auth = { epoch: 'native-process', generation: String(revision), revision: String(revision), active: true };
  signedIn = true; events = new Set(); profile = undefined; settings = undefined;
  pendingIssue = false; profileVerified = false;
  vi.stubGlobal('navigator', { language: 'ko-KR' });
  holder.current = {
    status: vi.fn(async () => status()),
    authSnapshot: vi.fn(async () => ({ auth: { ...auth } })),
    addListener: vi.fn(async (name: string, callback: (event: { auth: NativeAuthSnapshot }) => void) => {
      if (name === 'authChanged') events.add(callback);
      return { remove: async () => { events.delete(callback); } };
    }),
    signIn: vi.fn(async () => { change(true); pendingIssue = true; profileVerified = false; return { auth: { ...auth }, signedIn: true, restoreAllowed: false }; }),
    completeSession: vi.fn(async (options: { authRef: string }) => {
      if (options.authRef !== nativeAuthRef(auth) || !profileVerified) throw failure('AUTH_ATTEMPT_ENDED', 409);
      pendingIssue = false;
      auth = { ...auth, revision: String(++revision) }; for (const event of events) event({ auth: { ...auth } });
      return { auth: { ...auth }, signedIn: true, restoreAllowed: true };
    }),
    clearSession: vi.fn(async (options?: { authRef?: string }) => {
      if (options?.authRef && options.authRef !== nativeAuthRef(auth)) throw failure('AUTH_ATTEMPT_ENDED', 409);
      change(false); pendingIssue = false; return { auth: { ...auth }, signedIn: false, restoreAllowed: false };
    }),
    endSession: vi.fn(async () => { change(false); pendingIssue = false; return { auth: { ...auth }, serverConfirmed: true, localConfirmed: true, scopeCleared: true }; }),
    request: vi.fn(async ({ path }: { path: string }) => {
      const captured = { ...auth };
      if (path === '/me') {
        const result = profile ? await profile() : envelope({ userId: 'native-user', householdId: 'native-home' }, captured);
        if (captured.generation === auth.generation && (result as { status: number }).status === 200) profileVerified = true;
        return result;
      }
      if (path === '/me/settings') return settings ? settings() : envelope({ revision: 0 }, captured);
      return envelope({ items: [{ reminderId: 'native-task', title: '보호 업무', trigger: {} }] }, captured);
    }),
    bind: vi.fn(async () => status()), locale: vi.fn(async () => {}), takeReminder: vi.fn(async () => ({})),
  };
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const render = () => act(async () => root.render(<MemoryRouter><App /></MemoryRouter>));
async function click(label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(value => value.textContent === label);
  expect(button).toBeDefined(); await act(async () => button!.click());
}
it('keeps native issuance separate from profile 503 and retries the same captured credential after logout', async () => {
  await render(); await click('로그아웃');
  let first = true;
  profile = async () => { if (first) { first = false; throw failure('UNAVAILABLE', 503); } return envelope({ userId: 'new-native', householdId: 'native-home' }); };
  await click('Google 로그인 시작');
  expect(host.textContent).not.toContain('보호 업무');
  expect(holder.current.signIn).toHaveBeenCalledTimes(1);
  expect(holder.current.clearSession).not.toHaveBeenCalled();
  await click('다시 시도');
  expect(host.textContent).toContain('보호 업무');
  expect(holder.current.signIn).toHaveBeenCalledTimes(1);
  expect(holder.current.signIn!.mock.calls[0]?.[0]?.authRef).toEqual(expect.any(String));
});
it('does not activate an old native profile delivered after native termination', async () => {
  const pending = deferred<unknown>(); const captured = { ...auth }; profile = () => pending.promise;
  await render(); await act(async () => change(false));
  await act(async () => pending.resolve(envelope({ userId: 'old-native', householdId: 'native-home' }, captured)));
  expect(host.textContent).not.toContain('보호 업무');
  expect(holder.current.clearSession).not.toHaveBeenCalled();
});
it('does not clear new native credentials when an old business 401 arrives over the bridge', async () => {
  const pending = deferred<unknown>(); const captured = { ...auth }; settings = () => pending.promise;
  await render(); expect(host.textContent).toContain('보호 업무');
  await act(async () => change(true));
  await act(async () => pending.reject(failure('UNAUTHENTICATED', 401, captured)));
  expect(holder.current.clearSession).not.toHaveBeenCalled();
  expect(signedIn).toBe(true);
  expect(host.textContent).not.toContain('보호 업무');
});
it('joins a newer initial auth event with an older delayed status without exposing protected work', async () => {
  const stale = status();
  holder.current.addListener = vi.fn(async (name: string, callback: (event: { auth: NativeAuthSnapshot }) => void) => {
    if (name === 'authChanged') { events.add(callback); change(false); }
    return { remove: async () => { events.delete(callback); } };
  });
  holder.current.status = vi.fn(async () => stale);
  await render();
  expect(host.textContent).not.toContain('보호 업무');
});
it('binds restored native credentials and cleanup to a non-secret captured reference', async () => {
  const attempt = { generation: 1, deadline: Date.now() + 15000, signal: new AbortController().signal, remaining: () => 15000, current: () => true };
  const credential = await restoreSession({ mode: 'android' }, attempt);
  expect(credential?.isCurrent).toEqual(expect.any(Function));
  expect(credential?.watch).toEqual(expect.any(Function));
  expect(credential?.nativeAuthRef).toBe(nativeAuthRef(auth));
  await credential!.signOut();
  expect(holder.current.clearSession).toHaveBeenCalledWith({ authRef: credential!.nativeAuthRef });
});
it('closes native work immediately on a current-generation cleanup event and removes its listener on unmount', async () => {
  await render(); expect(events.size).toBe(1);
  await act(async () => change(false)); expect(host.textContent).not.toContain('보호 업무');
  await act(async () => root.unmount()); root = createRoot(host);
  await Promise.resolve(); await Promise.resolve(); expect(events.size).toBe(0);
});
