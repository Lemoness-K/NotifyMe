import type { FirebaseOptions } from 'firebase/app';
import { androidDevice, type NativeFailure } from './device.js';
import { browserAuthState, type AuthMutation } from './browser-auth-state.js';
import { PersistentAuthClient } from './persistent-auth-client.js';
import { SdkPersistenceGate, type SdkPersistence } from './sdk-auth-storage.js';
import { NativeAuthState, nativeAuthRef, type NativeAuthStatus, type NativeAuthSnapshot } from './native-auth-state.js';
import type { AuthAttempt } from './auth-coordinator.js';
import { ApiError } from './api-error.js';
export { ApiError } from './api-error.js';

export type ClientConfig =
  | { mode: 'synthetic' }
  | { mode: 'android' }
  | { mode: 'google'; googleClientId: string; firebaseConfig: FirebaseOptions };
export type Role = 'ADMIN' | 'MEMBER';
export type Me = { userId: string; householdId?: string; defaultTimeZone?: string; householdRole?: Role };
export type Preferences = { revision: number; locale?: 'ko-KR' | 'en-US'; timeZone?: string };
type LoginProof = { firebaseToken: string; googleToken: string };
export type SetupAccount = { displayAccount: string; expiresAt: string };
export type LoginCredential = {
  token: (operation?: AuthMutation) => Promise<string | undefined>;
  signOut: (operation?: AuthMutation) => Promise<void>;
  setup?: SetupAccount;
  mutation?: AuthMutation;
  complete?: () => boolean | Promise<boolean>;
  watch?: (callback: () => void) => () => void;
  isCurrent?: () => boolean;
  storageBlocked?: () => boolean;
  nativeAuthRef?: string;
  nativeSuperseded?: () => boolean;
  clear?: (operation?: AuthMutation) => Promise<void>;
  webMutation?: boolean;
  retain?: () => void;
  release?: () => void;
};
type ReminderTrigger = { kind?: 'TIME' | 'LOCATION'; scheduledAt?: string; timeZone?: string; placeName?: string; latitude?: number;
  longitude?: number; radiusM?: number; durationMinutes?: number; event?: string };
export type Reminder = {
  reminderId: string; title: string; description?: string; trigger: ReminderTrigger;
  assigneeIds?: string[]; requesterId?: string; revision?: number; lifecycle?: string; pendingVerificationCount?: number;
  latestOccurrenceState?: string;
  verification?: { enabled: boolean; verifierId?: string };
  recurrence?: { frequency: string; interval?: number; endOn?: string; weekdays?: string[]; monthDays?: number[]; lastDayOfMonth?: boolean };
  currentOccurrence?: WorkOccurrence | null;
};
export type WorkOccurrence = { occurrenceId: string; revision: number; scheduledAt: string | null; state: string; allowedActions?: string[];
  override?: { title?: string; description?: string; trigger?: ReminderTrigger } };

function retryDeadline(header: string | null, now: number): number | undefined {
  if (!header) return;
  const value = header.trim();
  let deadline: number;
  if (/^\d+$/.test(value)) deadline = now + Number(value) * 1000;
  else {
    // HTTP dates have a weekday and a time of day, unlike ISO dates and other values Date.parse accepts.
    if (!/^[A-Za-z]{3,9}[, ].+ \d{2}:\d{2}:\d{2} (?:GMT|\d{4})$/.test(value)) return;
    deadline = Date.parse(value);
  }
  if (deadline > now && Number.isFinite(new Date(deadline).getTime())) return deadline;
}

export function deviceError(failure: unknown) {
  if (failure instanceof ApiError) return failure;
  const { code, data } = (typeof failure === 'object' && failure !== null ? failure : {}) as NativeFailure;
  const status = data?.status;
  const error = data?.body;
  return new ApiError(status === 429 ? 'RATE_LIMITED' : error?.code ?? code ?? 'UNAVAILABLE',
    typeof error?.details?.field === 'string' ? error.details.field : undefined, status,
    retryDeadline(data?.retryAfter ?? null, Date.now()), error?.details);
}

type NativeDevice = NonNullable<ReturnType<typeof androidDevice>>;
const nativeStates = new WeakMap<NativeDevice, NativeAuthState>();
function nativeState(device: NativeDevice) {
  let state = nativeStates.get(device);
  if (!state) { state = new NativeAuthState(device); nativeStates.set(device, state); }
  return state;
}
async function verifyNative(state: NativeAuthState, reference: string, signedIn = true) {
  try { await state.verify(reference, signedIn); } catch (failure) { throw deviceError(failure); }
}
function nativeCredential(device: NativeDevice, issued: NativeAuthStatus): LoginCredential {
  const state = nativeState(device), identity = issued.auth;
  let reference = nativeAuthRef(identity);
  state.mergeStatus(issued);
  if (!state.identityCurrent(identity)) throw new ApiError('AUTH_ATTEMPT_ENDED');
  const mutationReference = () => { reference = state.referenceFor(identity) ?? reference; return reference; };
  return { get nativeAuthRef() { return mutationReference(); }, isCurrent: () => state.identityCurrent(identity),
    nativeSuperseded: () => state.superseded(mutationReference()) && !state.identityCurrent(identity),
    watch: callback => state.watch(callback), token: async () => {
      try { await state.prepare(); } catch (failure) { throw deviceError(failure); }
      if (!state.identityCurrent(identity)) throw new ApiError('AUTH_ATTEMPT_ENDED');
      return undefined;
    }, complete: issued.restoreAllowed === false ? async () => {
      if (!state.identityCurrent(identity)) throw new ApiError('AUTH_ATTEMPT_ENDED');
      const completed = await device.completeSession({ authRef: mutationReference() }).catch(failure => { throw deviceError(failure); });
      state.mergeStatus(completed);
      if (!state.identityCurrent(identity)) throw new ApiError('AUTH_ATTEMPT_ENDED');
      reference = nativeAuthRef(completed.auth);
      await verifyNative(state, reference);
      return true;
    } : undefined,
    signOut: async () => {
      if (!state.identityCurrent(identity)) throw new ApiError('AUTH_ATTEMPT_ENDED');
      try {
        const ended = await device.clearSession({ authRef: mutationReference() });
        const endedReference = nativeAuthRef(ended.auth);
        state.merge(ended.auth, false);
        await verifyNative(state, endedReference, false);
      } catch (failure) { throw deviceError(failure); }
      finally { state.release(); }
    } };
}
export async function endNativeSession(reference?: string, captured?: (reference: string) => void) {
  const device = androidDevice();
  if (!device) throw new ApiError('UNAVAILABLE');
  const state = nativeState(device);
  try {
    if (!reference) reference = nativeAuthRef((await device.authSnapshot()).auth);
    captured?.(reference);
    const ended = await device.endSession({ authRef: reference });
    state.merge(ended.auth, false);
    await verifyNative(state, nativeAuthRef(ended.auth), false);
    return ended;
  } catch (failure) { throw deviceError(failure); }
  finally { state.release(); }
}

export async function api<T>(path: string, token?: string, init: RequestInit & { authBudgetMs?: number; nativeAuthRef?: string } = {}, key?: string,
  onHeaders?: () => void): Promise<T> {
  const headers = new Headers(init.headers);
  const device = androidDevice();
  if (device) {
    init.signal?.throwIfAborted();
    const state = nativeState(device);
    let reference: string;
    let originAuth: NativeAuthSnapshot;
    try {
      const snapshot = await state.prepare();
      reference = init.nativeAuthRef ?? nativeAuthRef(snapshot.auth);
      originAuth = snapshot.auth;
      if (!state.current(reference)) throw new ApiError('AUTH_ATTEMPT_ENDED');
    } catch (failure) { throw deviceError(failure); }
    try {
      const result = await device.request({ path, authRef: reference, auth: originAuth, method: init.method ?? 'GET', key, revision: headers.get('If-Match') ?? undefined,
        timeoutMs: init.authBudgetMs === undefined ? undefined : Math.max(1, Math.min(15_000, Math.floor(init.authBudgetMs))),
        ...(init.body ? { body: JSON.parse(String(init.body)) } : {}) });
      init.signal?.throwIfAborted();
      state.accepts(reference, result.auth);
      if (result.authRef !== reference || result.generation !== result.auth.generation) throw new ApiError('AUTH_ATTEMPT_ENDED');
      await verifyNative(state, reference);
      init.signal?.throwIfAborted();
      return (result.status === 204 ? undefined : result.body) as T;
    } catch (failure) {
      init.signal?.throwIfAborted();
      if (failure instanceof ApiError) throw failure;
      const data = (failure as NativeFailure | null)?.data;
      // 오래된 401이 새 자격 정리를 시작하지 않도록 현재 native snapshot을 먼저 확인한다.
      await verifyNative(state, reference);
      state.accepts(reference, data?.auth);
      if (data?.authRef !== reference || data?.generation !== data?.auth?.generation) throw new ApiError('AUTH_ATTEMPT_ENDED');
      throw deviceError(failure);
    }
  }
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (key) headers.set('Idempotency-Key', key);
  const { authBudgetMs: _budget, nativeAuthRef: _reference, ...options } = init;
  const response = await fetch('/api/v1' + path, { ...options, headers, credentials: 'same-origin' });
  onHeaders?.();
  if (!response.ok) {
    const retryAt = response.status === 429 || response.status === 503
      ? retryDeadline(response.headers.get('Retry-After'), Date.now())
      : undefined;
    const error = await response.json().catch(() => ({}));
    const code = response.status === 429 ? 'RATE_LIMITED' : error?.code;
    throw new ApiError(typeof code === 'string' ? code : 'UNAVAILABLE',
      typeof error?.details?.field === 'string' ? error.details.field : undefined, response.status, retryAt,
      typeof error?.details === 'object' && error.details !== null ? error.details : undefined);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

type GoogleIdentity = {
  initialize(config: { client_id: string; nonce: string; callback: (response: { credential: string }) => void }): void;
  renderButton(element: HTMLElement, config: { theme: 'outline'; size: 'large' }): void;
};
const googleIdentity = () => (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;

let providerClient: Promise<PersistentAuthClient> | undefined;
function webProvider(config: Extract<ClientConfig, { mode: 'google' }>) {
  return providerClient ??= (async () => {
    const [app, sdk] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const instance = app.getApps().length ? app.getApp() : app.initializeApp(config.firebaseConfig);
    let auth: ReturnType<typeof sdk.getAuth>;
    const listeners = new Set<() => void>();
    let healthy = true;
    let identityVersion = 0;
    const gate = new SdkPersistenceGate(() => browserAuthState().begin('SDK'),
      () => { healthy = false; for (const callback of listeners) callback(); },
      () => { identityVersion++; for (const callback of listeners) callback(); });
    // This adapter depends on the pinned SDK's internal Persistence methods; unsupported SDK shapes fail closed.
    const Base = sdk.browserLocalPersistence as unknown as new () => SdkPersistence;
    class CoordinatedLocal {
      readonly type = 'LOCAL' as const;
      private readonly delegate = gate.persistence(new Base());
      _isAvailable = () => this.delegate._isAvailable();
      _get = (key: string) => this.delegate._get(key);
      _set = (key: string, value: unknown) => this.delegate._set(key, value);
      _remove = (key: string) => this.delegate._remove(key);
      _addListener = (key: string, listener: (value: unknown) => void) => this.delegate._addListener(key, listener);
      _removeListener = (key: string, listener: (value: unknown) => void) => this.delegate._removeListener(key, listener);
    }
    const client = new PersistentAuthClient({ setLocal: async operation => {
      if (!operation) throw new ApiError('AUTH_STORAGE_BLOCKED');
      await gate.permitted(async () => {
        auth = sdk.initializeAuth(instance, { persistence: CoordinatedLocal as unknown as typeof sdk.browserLocalPersistence });
        gate.bind(auth);
        await auth.authStateReady();
      }, operation);
    },
      ready: async () => { await auth.authStateReady(); }, current: () => auth?.currentUser ?? null, usable: () => healthy, identityVersion: () => identityVersion,
      signIn: async (token, operation) => {
        if (!operation) throw new ApiError('AUTH_STORAGE_BLOCKED');
        const user = await gate.permitted(async () => (await sdk.signInWithCredential(auth, sdk.GoogleAuthProvider.credential(token))).user, operation);
        healthy = true;
        return user;
      },
      signOut: operation => {
        if (!operation) throw new ApiError('AUTH_STORAGE_BLOCKED');
        return gate.permitted(() => sdk.signOut(auth), operation);
      }, subscribe: callback => {
        listeners.add(callback); const stop = sdk.onAuthStateChanged(auth, user => gate.notify(callback, user === null));
        return () => { listeners.delete(callback); stop(); };
      } }, (send, operation, check) => gate.token(send, operation, check));
    return client;
  })();
}
const checkAttempt = (attempt?: AuthAttempt) => {
  if (attempt && !attempt.current()) throw new ApiError('AUTH_ATTEMPT_ENDED');
};
export function authRequest<T>(credential: LoginCredential, path: string, token?: string, init: RequestInit = {}, key?: string) {
  if (credential.webMutation && !credential.mutation) return Promise.reject(new ApiError('AUTH_ATTEMPT_ENDED'));
  return credential.mutation ? credential.mutation.effect(headers => api<T>(path, token, init, key, headers)) : api<T>(path, token, init, key);
}
export async function restoreSession(config: ClientConfig, attempt: AuthAttempt): Promise<LoginCredential | undefined> {
  checkAttempt(attempt);
  if (config.mode === 'synthetic') return;
  if (config.mode === 'android') {
    const device = androidDevice();
    if (!device) return;
    const state = nativeState(device);
    let status: NativeAuthStatus;
    try { status = await state.prepare(); }
    catch (failure) { throw deviceError(failure); }
    if (!attempt.current() || !status.signedIn || status.restoreAllowed === false) { state.release(); checkAttempt(attempt); return; }
    return nativeCredential(device, status);
  }
  const state = browserAuthState();
  if (state.logoutKeys().length) return;
  await state.idle(); checkAttempt(attempt);
  if (state.logoutKeys().length) return;
  const provider = await webProvider(config); checkAttempt(attempt);
  if (!provider.prepared) {
    const operation = await state.begin('SDK');
    try { checkAttempt(attempt); await provider.prepare(operation); } finally { operation.finish(); }
  }
  checkAttempt(attempt);
  if (state.logoutKeys().length) return;
  const credential = provider.credential();
  if (!credential) return;
  return { ...credential, clear: credential.signOut, signOut: () => state.clearProvider(operation => credential.signOut(operation)), watch: callback => provider.subscribe(callback) };
}

async function googleProof(clientId: string, nonce: string, elementId: string, signal?: AbortSignal): Promise<string> {
  if (!googleIdentity()) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new ApiError('AUTH_PROVIDER_UNAVAILABLE'));
      };
      document.head.append(script);
    });
  }
  const vendor = googleIdentity();
  const button = document.getElementById(elementId);
  if (!vendor || !button) throw new ApiError('AUTH_PROVIDER_UNAVAILABLE');
  signal?.throwIfAborted();
  let removeAbort = () => {};
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new ApiError('UNAUTHENTICATED')), 240_000);
      const abort = () => { window.clearTimeout(timer); reject(new ApiError('AUTH_ATTEMPT_ENDED')); };
      signal?.addEventListener('abort', abort, { once: true });
      removeAbort = () => signal?.removeEventListener('abort', abort);
      vendor.initialize({ client_id: clientId, nonce, callback: ({ credential }) => {
        if (signal?.aborted) return;
        window.clearTimeout(timer);
        resolve(credential);
      } });
      vendor.renderButton(button, { theme: 'outline', size: 'large' });
    });
  } finally {
    removeAbort();
    button.replaceChildren();
  }
}

export async function openSession(config: ClientConfig, buttonId: string,
  invitation?: { code: string; key: string }, attempt?: AuthAttempt): Promise<LoginCredential> {
  checkAttempt(attempt);
  if (config.mode === 'android') {
    const device = androidDevice();
    if (!device) throw new ApiError('UNAVAILABLE');
    const state = nativeState(device);
    try {
      const before = await state.prepare(); checkAttempt(attempt);
      const issued = await device.signIn({ authRef: nativeAuthRef(before.auth), invitation });
      checkAttempt(attempt);
      return nativeCredential(device, issued);
    } catch (failure) { state.release(); throw deviceError(failure); }
  }
  const state = browserAuthState();
  const captured = state.logoutKeys();
  const operation = await state.begin('LOGIN');
  let held = true;
  let stopIdentity = () => {};
  const abort = () => { stopIdentity(); held = false; operation.finish(); };
  attempt?.signal.addEventListener('abort', abort, { once: true });
  const finish = () => { attempt?.signal.removeEventListener('abort', abort); stopIdentity(); held = false; operation.finish(); };
  let credential: LoginCredential | undefined;
  const request = <T>(path: string, token?: string, init?: RequestInit, key?: string) => {
    checkAttempt(attempt);
    if (credential?.isCurrent?.() === false) throw new ApiError('AUTH_ATTEMPT_ENDED');
    operation.check?.();
    return operation.effect(headers => api<T>(path, token, init, key, headers));
  };
  try {
    checkAttempt(attempt);
    const provider = config.mode === 'google' ? await webProvider(config) : undefined;
    checkAttempt(attempt);
    if (provider) await provider.prepare(operation);
    const { nonce, issuedAt } = await request<{ nonce: string; issuedAt: string }>('/sessions/challenges', undefined, { method: 'POST' });
    const nextSecond = (Math.floor(Date.parse(issuedAt) / 1000) + 1) * 1000;
    let googleToken: string;
    if (config.mode === 'synthetic') {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, nextSecond - Date.now() + 30)));
      const proof = await request<LoginProof>('/sessions/local-proof', undefined, {
        method: 'POST', body: JSON.stringify({ nonce, ...(invitation ? { account: 'member' } : {}) }),
      });
      googleToken = proof.googleToken;
      credential = { token: async () => proof.firebaseToken, signOut: async () => {} };
    } else {
      googleToken = await googleProof(config.googleClientId, nonce, buttonId, attempt?.signal);
      checkAttempt(attempt);
      await new Promise(resolve => setTimeout(resolve, Math.max(0, nextSecond - Date.now() + 30)));
      checkAttempt(attempt);
      credential = await provider!.signIn(googleToken, operation);
      stopIdentity = provider!.subscribe(() => { if (credential?.isCurrent?.() === false) finish(); });
      if (!held) stopIdentity();
    }
    checkAttempt(attempt);
    const bearer = await credential.token(operation); checkAttempt(attempt);
    if (invitation) {
      await request('/invitations/accept', bearer, { method: 'POST', body: JSON.stringify({ code: invitation.code }) }, invitation.key);
    }
    const result = await request<{ setup?: SetupAccount }>('/sessions', bearer, {
      method: 'POST', body: JSON.stringify({ googleToken, ...(!invitation ? { setup: true } : {}) }),
    });
    const raw = credential;
    return { ...raw, token: override => raw.token(override ?? (held ? operation : undefined)), webMutation: true,
      retain: () => attempt?.signal.removeEventListener('abort', abort), release: finish, clear: raw.signOut, setup: result?.setup, get mutation() { return held ? operation : undefined; },
      complete: () => {
        try { if (!held || raw.isCurrent?.() === false) throw new ApiError('AUTH_ATTEMPT_ENDED'); return state.completeLogin(captured); }
        finally { finish(); }
      },
      signOut: async () => {
        if (held) {
          stopIdentity();
          try { await operation.cleanup(() => raw.signOut(operation)); } finally { finish(); }
        } else await state.clearProvider(deletion => raw.signOut(deletion));
      },
      watch: provider ? callback => provider.subscribe(callback) : undefined,
    };
  } catch (error) {
    stopIdentity();
    try { if (credential) await operation.cleanup(() => credential!.signOut(operation)); } catch { /* Keep the original failure and uncertain journal. */ }
    finish();
    throw error;
  }
}

