import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import { api, authRequest, ApiError, deviceError, endNativeSession, openSession, restoreSession, type ClientConfig, type LoginCredential, type Me, type Preferences,
  type Reminder, type SetupAccount } from './client.js';
import { errorText, localeFor, retryAfterText, words } from './messages.js';
import { HouseholdPreferences, Invitations, Members, PersonalPreferences, SettingsHome } from './Settings.js';
import { WorkBadge, WorkOptions, workFormFields, type TriggerMode } from './work-form.js';
import { workErrorText, workLabel, workWords } from './work-messages.js';
import { WorkDetail, WorkHistory, WorkSchedule } from './work-pages.js';
import { androidDevice, type DeviceStatus } from './device.js';
import { CapacityAdjustment, InstallationSettings } from './InstallationSettings.js';
import { AuthCoordinator, type AuthAttempt, type AuthState } from './auth-coordinator.js';
import { browserAuthState, journalKey, logoutPrefix } from './browser-auth-state.js';

export { errorText, localeFor };
type Locale = ReturnType<typeof localeFor>;
type CreateAttempt = { key: string; title: string; description: string; localTime: string; retryAt?: number };
export type Session = {
  nativeAuthRef?: string;
  me: Me;
  request: <T>(path: string, init?: RequestInit, key?: string) => Promise<T>;
  end: () => void;
  signOut: () => Promise<void>;
  pendingCreates: Map<string, CreateAttempt>;
  pendingWrites: Map<string, { key: string; retryAt?: number }>;
  installation?: DeviceStatus;
  installationError?: ApiError;
  retryInstallation?: () => void;
};
export type PageProps = { session: Session; locale: Locale };

function readInvitation(path: string, hash: string) {
  if (path !== '/invite' || !hash.slice(1)) return undefined;
  return { code: hash.slice(1), key: '' };
}

const setupHintKey = 'notify-me-setup-pending';
function getSetupHint() {
  try { return sessionStorage.getItem(setupHintKey) === '1'; }
  catch { return false; }
}

function writeSetupHint(active: boolean) {
  try {
    if (active) sessionStorage.setItem(setupHintKey, '1');
    else sessionStorage.removeItem(setupHintKey);
  } catch { /* Optional guidance for refresh; credentials stay in the browser session. */ }
}

export function App() {
  const [deviceLocale] = useState(() => localeFor(typeof navigator === 'undefined' ? 'ko-KR' : navigator.language));
  const [config, setConfig] = useState<ClientConfig>();
  const [session, setSession] = useState<Session>();
  const [setup, setSetup] = useState<{ account: SetupAccount; credential: LoginCredential }>();
  const [setupHint, setSetupHint] = useState(getSetupHint);
  const setupSubmit = useRef<object>(undefined);
  const setupHeading = useRef<HTMLHeadingElement>(null);
  const [profile, setProfile] = useState<Me>();
  const [preferences, setPreferences] = useState<Preferences>();
  const [installation, setInstallation] = useState<DeviceStatus>();
  const [installationError, setInstallationError] = useState<ApiError>();
  const activeSession = useRef<Session>(undefined);
  const signOutPending = useRef<Promise<void>>(undefined);
  const [error, setError] = useState('');
  const [cleanupWarning, setCleanupWarning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coordinator] = useState(() => new AuthCoordinator<{ credential: LoginCredential; me?: Me; attempt: AuthAttempt }>());
  const [authState, setAuthState] = useState<AuthState>(coordinator.state);
  const authCredential = useRef<LoginCredential>(undefined);
  const authAttempt = useRef<AuthAttempt>(undefined);
  const loginPending = useRef(false);
  const localLogout = useRef(false);
  const authAction = useRef(0);
  const profileRetry = useRef<LoginCredential>(undefined);
  const stopIdentityWatch = useRef<(() => void)>(undefined);
  const [retryAt, setRetryAt] = useState<number>();
  const navigate = useNavigate();
  const location = useLocation();
  const [invitation, setInvitation] = useState(() => readInvitation(location.pathname, location.hash));
  const inviting = location.pathname === '/invite' && !session;
  const storedLocale = preferences?.locale;
  const locale = storedLocale === 'ko-KR' || storedLocale === 'en-US' ? storedLocale : deviceLocale;
  const text = words[locale];
  async function loadConfig() {
    setError('');
    try {
      const device = androidDevice();
      const loaded = device ? { mode: 'android' } as const : await api<ClientConfig>('/client-config');
      setConfig(loaded);
      if (!inviting && !setupHint && loaded.mode !== 'synthetic') await login(loaded, true);
    }
    catch { setError('UNAVAILABLE'); }
  }
  useEffect(() => {
    const unsubscribe = coordinator.subscribe(state => {
      setAuthState(state);
      if (state.code) setError(state.code);
      if (!['RESTORING', 'SIGNING_IN'].includes(state.phase)) { setBusy(false); loginPending.current = false; }
    });
    return () => {
      authAction.current++; stopIdentityWatch.current?.(); unsubscribe(); coordinator.dispose(); activeSession.current?.end(); authCredential.current?.mutation?.finish();
    };
  }, [coordinator]);
  useEffect(() => {
    void loadConfig();
  }, []);
  useEffect(() => { if (setup) setupHeading.current?.focus(); }, [setup]);
  useEffect(() => {
    if (!config || config.mode === 'android') return;
    const change = (event: StorageEvent) => {
      if (event.key !== null && event.key !== journalKey && !event.key.startsWith(logoutPrefix)) return;
      if (event.key === journalKey) {
        try { if (event.newValue !== window.localStorage.getItem(journalKey)) return; }
        catch {
          if (activeSession.current) closeSession(activeSession.current);
          coordinator.invalidate('STORAGE_BLOCKED');
          setError('AUTH_STORAGE_BLOCKED');
          return;
        }
        try {
          const record = JSON.parse(event.newValue ?? event.oldValue ?? 'null');
          if (record?.version === 1 && record.kind === 'SDK' && ['SETTLED', 'UNSETTLED'].includes(record.phase)) return;
        } catch { /* Malformed coordination data must still close the protected view. */ }
      }
      const interruptedManual = coordinator.state.phase === 'SIGNING_IN';
      authAction.current++;
      profileRetry.current = undefined; setupSubmit.current = undefined;
      coordinator.invalidate('SIGNED_OUT'); loginPending.current = false;
      authCredential.current?.mutation?.finish();
      if (activeSession.current) closeSession(activeSession.current);
      setSetup(undefined);
      if (interruptedManual) setError('AUTH_ATTEMPT_ENDED');
      try {
        if (!localLogout.current && !browserAuthState().logoutKeys().length) void login(config, true);
      } catch { setError('AUTH_STORAGE_BLOCKED'); }
    };
    window.addEventListener('storage', change);
    return () => window.removeEventListener('storage', change);
  }, [config, coordinator]);
  useEffect(() => {
    document.documentElement.lang = locale;
    if (session) void androidDevice()?.locale({ locale: locale === 'en-US' ? 'en' : 'ko' }).catch(() => {});
  }, [locale, session]);
  useEffect(() => {
    const device = androidDevice();
    if (!device || !session) return;
    const open = () => {
      void device.takeReminder().then(({ reminderId }) => {
        if (reminderId && activeSession.current === session) navigate('/reminders/' + encodeURIComponent(reminderId));
      }).catch(() => {});
    };
    const listener = device.addListener('reminderOpened', open);
    open();
    return () => { void listener.then((active) => active.remove()).catch(() => {}); };
  }, [navigate, session]);
  useEffect(() => {
    if (location.pathname === '/invite' && location.hash) {
      setInvitation(readInvitation(location.pathname, location.hash));
      navigate('/invite', { replace: true });
    }
  }, [location.pathname, location.hash, navigate]);

  function closeSession(current: Session, reason = '') {
    if (activeSession.current !== current) return;
    stopIdentityWatch.current?.(); stopIdentityWatch.current = undefined;
    activeSession.current = undefined;
    current.end();
    current.pendingCreates.clear();
    current.pendingWrites.clear();
    coordinator.invalidate(reason === 'UNAUTHENTICATED' ? 'REAUTH_REQUIRED' : 'SIGNED_OUT');
    setSession(undefined);
    setProfile(undefined);
    setPreferences(undefined);
    setInstallation(undefined);
    setInstallationError(undefined);
    setError(reason);
    navigate('/', { replace: true });
  }

  function checkCredential(credential: LoginCredential, attempt = authAttempt.current) {
    if (credential.storageBlocked?.()) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    if (attempt && !attempt.current() || credential.isCurrent?.() === false || authCredential.current !== credential) throw new ApiError('AUTH_ATTEMPT_ENDED');
  }
  function observeCredential(credential: LoginCredential) {
    stopIdentityWatch.current?.();
    stopIdentityWatch.current = credential.watch?.(() => {
      if (authCredential.current !== credential || credential.isCurrent?.() !== false) return;
      if (localLogout.current && !credential.nativeSuperseded?.() && ['SIGNING_OUT', 'LOCAL_SIGNED_OUT', 'STORAGE_BLOCKED'].includes(coordinator.state.phase)) return;
      authAction.current++; profileRetry.current = undefined; setupSubmit.current = undefined;
      credential.mutation?.finish();
      if (activeSession.current) closeSession(activeSession.current);
      coordinator.invalidate(credential.storageBlocked?.() ? 'STORAGE_BLOCKED' : 'REAUTH_REQUIRED'); loginPending.current = false;
      setSetup(undefined); setError(credential.storageBlocked?.() ? 'AUTH_STORAGE_BLOCKED' : 'AUTH_ATTEMPT_ENDED');
    });
  }
  async function login(loginConfig = config, restore = false, retryProfile = false) {
    const retained = retryProfile ? profileRetry.current : undefined;
    if (!loginConfig || loginPending.current || (retryAt !== undefined && Date.now() < retryAt) || restore && localLogout.current && !retained) return;
    if (restore && !retained && loginConfig.mode !== 'android') {
      try { if (browserAuthState().logoutKeys().length) { coordinator.invalidate('SIGNED_OUT'); return; } }
      catch { setError('AUTH_STORAGE_BLOCKED'); coordinator.invalidate('STORAGE_BLOCKED'); return; }
    }
    loginPending.current = true;
    authAction.current++;
    setupSubmit.current = undefined;
    if (!retained) {
      profileRetry.current = undefined;
      stopIdentityWatch.current?.(); stopIdentityWatch.current = undefined;
      authCredential.current?.mutation?.finish(); authCredential.current = undefined;
    }
    setError(previous => restore && previous === 'AUTH_ATTEMPT_ENDED' ? previous : '');
    setRetryAt(undefined);
    setBusy(true);
    const result = await coordinator.run(restore ? 'RESTORE' : 'MANUAL_LOGIN', async attempt => {
      authAttempt.current = attempt;
      await signOutPending.current;
      if (!attempt.current()) return;
      const join = inviting && invitation ? { ...invitation, key: invitation.key || crypto.randomUUID() } : undefined;
      if (join) setInvitation(join);
      let credential: LoginCredential | undefined;
      try {
        credential = retained ?? (restore ? await restoreSession(loginConfig, attempt) : await openSession(loginConfig, 'google-button', join, attempt));
        if (!attempt.current()) { credential?.mutation?.finish(); return; }
        if (!credential) return;
        authCredential.current = credential;
        observeCredential(credential);
        checkCredential(credential, attempt);
        const me = credential.setup ? undefined : await api<Me>('/me', await credential.token(), {
          signal: attempt.signal, authBudgetMs: Math.min(15_000, attempt.remaining()), nativeAuthRef: credential.nativeAuthRef,
        });
        checkCredential(credential, attempt);
        if (!credential.setup && credential.complete && !await credential.complete()) throw new ApiError('AUTH_ATTEMPT_ENDED');
        checkCredential(credential, attempt);
        return { credential, me, attempt };
      } catch (failure) {
        if (attempt.current()) {
          if (failure instanceof ApiError) setRetryAt(failure.retryAt);
          if (credential && credential.isCurrent?.() !== false && authCredential.current === credential) {
            if ((!restore || retained) && !credential.setup && !(failure instanceof ApiError && failure.status === 401) &&
                !(failure instanceof ApiError && failure.code === 'AUTH_ATTEMPT_ENDED')) {
              credential.retain?.(); profileRetry.current = credential;
            } else if (failure instanceof ApiError && failure.status === 401) {
              stopIdentityWatch.current?.(); stopIdentityWatch.current = undefined;
              await credential.signOut().catch(() => {});
            }
          }
        }
        throw failure;
      }
    });
    if (result?.attempt.current() && result.credential.isCurrent?.() !== false && authCredential.current === result.credential) {
      profileRetry.current = undefined;
      setError('');
      setCleanupWarning(false);
      if (result.credential.setup) {
        setSetup({ account: result.credential.setup, credential: result.credential }); rememberSetup(true);
      } else {
        localLogout.current = false;
        await activateSession(result.credential, result.me, result.attempt);
      }
    }
  }

  function rememberSetup(active: boolean) {
    setSetupHint(active);
    writeSetupHint(active);
  }

  async function activateSession(credential: LoginCredential, verified?: Me, attempt = authAttempt.current) {
    checkCredential(credential, attempt);
    const { token, signOut } = credential;
    const me = verified ?? await api<Me>('/me', await token(), { signal: attempt?.signal, nativeAuthRef: credential.nativeAuthRef });
    checkCredential(credential, attempt);
    if (credential.complete && credential.mutation && !await credential.complete()) throw new ApiError('AUTH_ATTEMPT_ENDED');
    checkCredential(credential, attempt);
    const controller = new AbortController();
    const signal = controller.signal;
    const current: Session = {
      me, nativeAuthRef: credential.nativeAuthRef, signOut, end: () => controller.abort(), pendingCreates: new Map(), pendingWrites: new Map(),
      async request<T>(path: string, init?: RequestInit, key?: string) {
        try {
          signal.throwIfAborted();
          const bearer = await token();
          signal.throwIfAborted();
          if (credential.isCurrent?.() === false) throw new ApiError('AUTH_ATTEMPT_ENDED');
          const result = await api<T>(path, bearer, { ...init, signal, nativeAuthRef: credential.nativeAuthRef }, key);
          signal.throwIfAborted();
          return result;
        } catch (failure) {
          if (!signal.aborted && failure instanceof ApiError && failure.status === 401) {
            if (!androidDevice()) browserAuthState().markLogout();
            closeSession(current, 'UNAUTHENTICATED');
            signOutPending.current = signOut().catch(() => {});
          } else if (!signal.aborted && path.startsWith('/households/') &&
              failure instanceof ApiError && ['HOUSEHOLD_ACCESS_DENIED', 'HOUSEHOLD_ACCESS_REVOKED'].includes(failure.code)) {
            current.pendingCreates.clear(); current.pendingWrites.clear(); setInstallation(undefined);
            setProfile({ userId: current.me.userId });
            void refreshProfile(current).catch(() => {});
          }
          throw failure;
        }
      },
    };
    activeSession.current = current;
    setSession(current);
    setProfile(me);
    setSetup(undefined);
    rememberSetup(false);
    if (androidDevice()) void bindInstallation(current);
    setInvitation(undefined);
    navigate('/reminders', { replace: true });
    // Account settings are optional on older servers and use the same session as the app.
    void current.request<Preferences>('/me/settings').then((saved) => {
      if (activeSession.current === current && Number.isInteger(saved.revision)) {
        setPreferences((existing) => existing && existing.revision > saved.revision ? existing : saved);
      }
    }).catch(() => {});
  }

  async function finishSetup(action: 'confirm' | 'cancel') {
    if (!setup || setupSubmit.current) return;
    const submission = {};
    setupSubmit.current = submission;
    setBusy(true);
    setError('');
    setRetryAt(undefined);
    const { credential } = setup;
    const generation = authAction.current, attempt = authAttempt.current, mutation = credential.mutation;
    const current = () => generation === authAction.current && setupSubmit.current === submission && authCredential.current === credential && credential.isCurrent?.() !== false && (!attempt || attempt.current());
    const check = () => { if (!current() || credential.webMutation && (!mutation || credential.mutation !== mutation)) throw new ApiError('AUTH_ATTEMPT_ENDED'); };
    const captured = { ...credential, mutation };
    let confirmed = false;
    try {
      check();
      const token = await credential.token();
      check();
      if (action === 'confirm') {
        await authRequest(captured, '/setup/confirm', token, { method: 'POST' });
        check();
        confirmed = true;
        await activateSession(credential);
      } else {
        await authRequest(captured, '/setup/candidate', token, { method: 'DELETE' });
        check();
        setSetup(undefined);
        rememberSetup(false);
        stopIdentityWatch.current?.(); stopIdentityWatch.current = undefined;
        await credential.signOut().catch(() => {});
      }
    } catch (failure) {
      if (!current()) return;
      if (failure instanceof ApiError) setRetryAt(failure.retryAt);
      const reauthenticate = confirmed || (failure instanceof ApiError &&
        (failure.status === 401 || failure.code === 'SETUP_EXPIRED'));
      if (reauthenticate) {
        setSetup(undefined);
        rememberSetup(true);
        stopIdentityWatch.current?.(); stopIdentityWatch.current = undefined;
        await credential.signOut().catch(() => {});
      }
      if (!current()) return;
      setError(action === 'cancel' ? 'SETUP_CANCEL_UNKNOWN' :
        failure instanceof ApiError && failure.code === 'SETUP_EXPIRED' ? failure.code : 'SETUP_RESULT_UNKNOWN');
    } finally {
      if (current()) { setupSubmit.current = undefined; setBusy(false); }
    }
  }

  async function logout() {
    if (authState.phase === 'SIGNING_OUT') return;
    const credential = authCredential.current;
    const action = ++authAction.current;
    profileRetry.current = undefined; setupSubmit.current = undefined;
    const current = activeSession.current;
    localLogout.current = true;
    loginPending.current = false;
    if (current) closeSession(current);
    coordinator.invalidate('SIGNING_OUT');
    setSetup(undefined);
    setError('');
    setBusy(true);
    setCleanupWarning(false);
    const barrier = !androidDevice() && browserAuthState().markLogout();
    let serverConfirmed = false, providerCleared = false;
    let nativeAttempted = false;
    let nativeCompleted = false;
    let nativeScopeCleared: boolean | undefined;
    let nativeReference = credential?.nativeAuthRef;
    const report = () => {
      if (action !== authAction.current) return;
      const durable = barrier || providerCleared || serverConfirmed;
      coordinator.invalidate(durable ? 'LOCAL_SIGNED_OUT' : 'STORAGE_BLOCKED');
      setError(!durable ? 'AUTH_LOGOUT_INCOMPLETE' : !serverConfirmed ? 'AUTH_LOGOUT_UNCONFIRMED' : '');
      setCleanupWarning(durable && nativeScopeCleared === false);
      setBusy(false);
    };
    const timer = setTimeout(report, 15_000);
    const checkAction = () => {
      if (action !== authAction.current) throw new ApiError('AUTH_ATTEMPT_ENDED');
    };
    try {
      if (androidDevice()) {
        nativeAttempted = true;
        const result = await endNativeSession(nativeReference, reference => { nativeReference = reference; });
        nativeCompleted = true;
        nativeScopeCleared = result.scopeCleared;
        serverConfirmed = result.serverConfirmed;
        providerCleared = result.localConfirmed;
      } else if (credential) {
        // A retained LOGIN lease is not authority for termination after a new logout marker.
        // End that executor, then bind token preparation and deletion to one LOGOUT owner.
        if (credential.release) credential.release(); else credential.mutation?.finish();
        const operation = await browserAuthState().begin('LOGOUT');
        try {
          checkAction();
        let tokenTimer: ReturnType<typeof setTimeout> | undefined;
        let bearer: string | undefined;
        let tokenReady = false;
        try {
          bearer = await Promise.race([credential.token(operation), new Promise<never>((_resolve, reject) => {
            tokenTimer = setTimeout(() => reject(new ApiError('AUTH_TIMEOUT')), 15_000);
          })]);
          tokenReady = true;
        } catch { /* Provider deletion must still be attempted when token preparation fails. */
        } finally { if (tokenTimer !== undefined) clearTimeout(tokenTimer); }
          checkAction();
            try { await operation.cleanup(async () => { checkAction(); await (credential.clear ?? credential.signOut)(operation); }); providerCleared = true; }
            catch { /* Still attempt server termination with the captured token. */ }
            checkAction();
            if (tokenReady) {
              await operation.effect(headers => { checkAction(); return api('/sessions/current', bearer, { method: 'DELETE' }, crypto.randomUUID(), headers); }, true);
              serverConfirmed = true;
            }
        } finally { operation.finish(); }
      }
    } catch { /* Server confirmation is separate from local deletion. */ }
    try { if (credential && !providerCleared && !nativeAttempted && action === authAction.current) {
      if (credential.clear) await browserAuthState().clearProvider(async deletion => { checkAction(); await credential.clear!(deletion); }, checkAction);
      else { checkAction(); await credential.signOut(); }
      providerCleared = true;
    } }
    catch { /* The durable barrier and server result are assessed independently. */ }
    if (nativeAttempted && !nativeCompleted && nativeReference !== undefined && action === authAction.current) {
      try { await androidDevice()!.clearSession({ authRef: nativeReference }); providerCleared = true; } catch { /* Report incomplete native deletion. */ }
    }
    clearTimeout(timer);
    if (action === authAction.current) authCredential.current = undefined;
    report();
  }

  async function bindInstallation(current: Session) {
    setInstallationError(undefined);
    try {
      const device = await androidDevice()?.bind({ authRef: current.nativeAuthRef });
      if (activeSession.current === current) setInstallation(device);
    } catch (failure) {
      if (activeSession.current === current) {
        setInstallation(undefined);
        setInstallationError(deviceError(failure));
      }
    }
  }

  async function refreshProfile(current = activeSession.current) {
    if (!current) return;
    const me = await current.request<Me>('/me');
    if (activeSession.current === current) {
      setInstallation(undefined);
      setProfile(me);
      if (androidDevice()) void bindInstallation(current);
    }
  }

  const viewSession = session && profile ? { ...session, me: profile, installation, installationError,
    retryInstallation: () => void bindInstallation(session) } : session;
  return <main>
    <header><h1><Link className="home-link" to="/reminders">Notify Me</Link></h1>
      {session && <nav aria-label={text.navigation}>
        {profile?.householdId && <Link to="/reminders">{text.reminders}</Link>}
        {profile?.householdId && <Link to="/reminders/history">{workWords[locale].history}</Link>}
        {profile?.householdId && <Link to="/reminders/archive">{workWords[locale].archive}</Link>}
        <Link to="/settings">{text.settings}</Link>
      </nav>}
      {(session || setup || profileRetry.current || authState.phase === 'RESTORING' || authState.phase === 'SIGNING_IN') && <button type="button" data-testid="auth-logout"
        onClick={() => void logout()} disabled={authState.phase === 'SIGNING_OUT'}>{text.logout}</button>}
    </header>
    {error && <p role="alert">{errorText(locale, error)}</p>}
    {cleanupWarning && <p role="alert">{text.AUTH_DEVICE_CLEANUP_UNCONFIRMED}</p>}
    {retryAt !== undefined && <p role="status">{retryAfterText(locale, retryAt)}</p>}
    {setup ? <section className="panel" aria-labelledby="setup-heading" aria-busy={busy}>
      <h2 id="setup-heading" ref={setupHeading} tabIndex={-1}>{text.setupHeading}</h2>
      <p className="setup-account">{text.setupAccount} <strong>{setup.account.displayAccount}</strong></p>
      <p>{text.setupExplanation}</p>
      <div className="form-actions">
        <button type="button" className="primary" data-testid="setup-confirm" onClick={() => void finishSetup('confirm')} disabled={busy}>
          {text.setupStart}
        </button>
        <button type="button" data-testid="setup-cancel" onClick={() => void finishSetup('cancel')} disabled={busy}>{text.cancel}</button>
      </div>
      {busy && <p role="status">{authState.phase === 'RESTORING' ? text.restoring : text.loading}</p>}
    </section> : !session ? <section className="panel">
      <h2>{inviting ? text.inviteJoin : text.login}</h2>
      {!inviting && setupHint && <p>{text.setupReauthenticate}</p>}
      {inviting && !invitation ? <p role="alert">{text.INVITATION_INVALID}</p> :
        <button type="button" className="primary" onClick={() => void login()} disabled={busy || !config}>
          {inviting ? config?.mode === 'synthetic' ? text.localJoin : text.googleJoin
            : config?.mode === 'synthetic' ? text.localLogin : text.googleLogin}
        </button>}
      {inviting && <Link to="/">{text.login}</Link>}
      {busy && <p role="status">{authState.phase === 'RESTORING' ? text.restoring : text.loading}</p>}
      {config && authState.phase === 'RETRYABLE' && <button type="button" data-testid="auth-retry"
        disabled={busy} onClick={() => void login(config, true, true)}>{text.retry}</button>}
      {config?.mode === 'google' && <div id="google-button" />}
      {!config && error && <button type="button" onClick={() => void loadConfig()}>{text.retry}</button>}
    </section> : viewSession &&
      <Routes>
        <Route path="/settings" element={<SettingsHome session={viewSession} locale={locale} />} />
        <Route path="/settings/personal" element={<PersonalPreferences session={viewSession} locale={locale} onSaved={setPreferences} />} />
        <Route path="/settings/household" element={<HouseholdPreferences session={viewSession} locale={locale} onSaved={refreshProfile} />} />
        <Route path="/settings/installation" element={<InstallationSettings session={viewSession} locale={locale} />} />
        <Route path="/household/members" element={<Members session={viewSession} locale={locale} onSaved={refreshProfile} />} />
        <Route path="/household/invitations" element={<Invitations session={viewSession} locale={locale} />} />
        <Route path="/reminders/new" element={viewSession.me.householdId
          ? <ReminderForm session={viewSession} locale={locale} /> : <p role="alert">{text.noHousehold}</p>} />
        {viewSession.me.householdId && <>
          <Route path="/reminders/history" element={<WorkHistory session={viewSession} locale={locale} displayTimeZone={preferences?.timeZone} />} />
          <Route path="/reminders/archive" element={<ReminderList key="archive" archived session={viewSession} locale={locale} displayTimeZone={preferences?.timeZone} />} />
          <Route path="/reminders/:reminderId" element={<WorkDetail session={viewSession} locale={locale} displayTimeZone={preferences?.timeZone} />} />
          <Route path="/reminders/:reminderId/edit" element={<WorkDetail edit session={viewSession} locale={locale} displayTimeZone={preferences?.timeZone} />} />
        </>}
        <Route path="*" element={viewSession.me.householdId
          ? <ReminderList session={viewSession} locale={locale} displayTimeZone={preferences?.timeZone} />
          : <p role="alert">{text.noHousehold}</p>} />
      </Routes>}
  </main>;
}

function listPath(householdId: string) {
  return '/households/' + encodeURIComponent(householdId) + '/reminders';
}

function ReminderList({ session, locale, displayTimeZone, archived }: PageProps & { displayTimeZone?: string; archived?: boolean }) {
  const text = words[locale];
  const work = workWords[locale];
  const [view, setView] = useState('MINE');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [sections, setSections] = useState<Record<string, string>>({});
  const [cursor, setCursor] = useState<string>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retryAt, setRetryAt] = useState<number>();
  const path = listPath(session.me.householdId ?? '');
  const requestFromSession = session.request;

  async function load(next?: string, signal?: AbortSignal) {
    if (!signal && retryAt !== undefined && retryAt > Date.now()) return;
    setLoading(true);
    setError('');
    setRetryAt(undefined);
    try {
      const filters = new URLSearchParams(archived ? [['bucket', 'ARCHIVED']] : [['view', view]]);
      if (next) filters.set('cursor', next);
      const suffix = '?' + filters;
      const result = await requestFromSession<{ items: Reminder[]; nextCursor?: string; sections?: Record<string, string> }>(path + suffix);
      if (!signal?.aborted) {
        setReminders((current) => next ? [...current, ...result.items] : result.items);
        setSections((current) => next ? { ...current, ...result.sections } : result.sections ?? {});
        setCursor(result.nextCursor);
      }
    } catch (failure) {
      if (!signal?.aborted) {
        if (failure instanceof ApiError) setRetryAt(failure.retryAt);
        setError(failure instanceof ApiError ? failure.code : 'UNAVAILABLE');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    const request = new AbortController();
    setReminders([]);
    setSections({});
    setCursor(undefined);
    void load(undefined, request.signal);
    return () => request.abort();
  }, [path, requestFromSession, view, archived]);

  const views = { MINE: work.mine, REQUESTED: work.requested, HOUSEHOLD: work.household };
  const groups = new Map<string, Reminder[]>();
  for (const item of reminders) {
    const section = sections[item.reminderId] ?? '';
    const group = groups.get(section);
    if (group) group.push(item);
    else groups.set(section, [item]);
  }

  return <section aria-labelledby="list-title" className="work-list">
    <div className="section-title"><h2 id="list-title">{archived ? work.archive : text.reminders}</h2>
      {!archived && <Link className="primary action" to="/reminders/new">{text.add}</Link>}
    </div>
    {!archived && <><div className="work-views" role="group" aria-label={text.reminders}>
      {Object.entries(views).map(([value, label]) => <button type="button" key={value} aria-pressed={view === value}
        onClick={() => setView(value)}>{label}</button>)}</div>
    <label className="list-view">{text.reminders}
      <select value={view} onChange={(event) => setView(event.currentTarget.value)}>
        {Object.entries(views).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label></>}
    {error && <p role="alert">{errorText(locale, error)}{' '}
      {retryAt !== undefined && retryAfterText(locale, retryAt)}{' '}
      <button type="button" onClick={() => void load(cursor)}>{text.retry}</button></p>}
    {loading && <p role="status">{text.loading}</p>}
    {!error && !loading && reminders.length === 0 && <p>{text.empty}</p>}
    {Array.from(groups, ([section, rows]) => <div key={section}>
      {section && <h3>{workLabel(locale, section)}</h3>}
      <ul className="reminders">{rows.map((item) => <li className="panel" key={item.reminderId}>
        {section ? <h4>{reminderTitle(item)}</h4> : <h3>{reminderTitle(item)}</h3>}
        <WorkSchedule item={item} locale={locale} displayTimeZone={displayTimeZone} />
        {item.currentOccurrence && <WorkBadge locale={locale} state={item.currentOccurrence.state} />}
        {!!item.pendingVerificationCount && <span className="work-badge">{work.pending} ({item.pendingVerificationCount})</span>}
        {(item.currentOccurrence?.override?.description ?? item.description) !== undefined &&
          <p className="original">{item.currentOccurrence?.override?.description ?? item.description}</p>}
      </li>)}</ul>
    </div>)}
    {cursor && !error && <button type="button" disabled={loading} onClick={() => void load(cursor)}>{text.more}</button>}
  </section>;
}

function reminderTitle(item: Reminder) {
  const title = item.currentOccurrence?.override?.title ?? item.title;
  return item.revision === undefined ? title : <Link to={'/reminders/' + encodeURIComponent(item.reminderId)}>{title}</Link>;
}

function ReminderForm({ session, locale }: PageProps) {
  const text = words[locale];
  const zone = session.me.defaultTimeZone ?? 'Asia/Seoul';
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState<Record<string, unknown>>();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<TriggerMode>('TIME');
  const [draft] = useState(() => Array.from(session.pendingCreates.values()).at(-1));
  const [retryAt, setRetryAt] = useState(() => {
    const deadline = draft?.retryAt;
    return deadline !== undefined && deadline > Date.now() ? deadline : undefined;
  });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title') ?? '');
    const description = String(data.get('description') ?? '');
    if (!title.trim()) {
      setError('TITLE_REQUIRED');
      (event.currentTarget.elements.namedItem('title') as HTMLInputElement).focus();
      return;
    }
    const localTime = String(data.get('scheduledAt') ?? '');
    let payload: ReturnType<typeof workFormFields>;
    try { payload = workFormFields(data, zone, mode); }
    catch (failure) {
      setError(failure instanceof ApiError ? failure.code : 'TIME_REQUIRED');
      const control = event.currentTarget.elements.namedItem('scheduledAt');
      if (control instanceof HTMLInputElement) control.focus();
      return;
    }
    const body = JSON.stringify({ title, description, ...payload });
    const pending = session.pendingCreates;
    const attempt: CreateAttempt = pending.get(body) ?? { key: crypto.randomUUID(), title, description, localTime };
    if (attempt.retryAt !== undefined && attempt.retryAt > Date.now()) {
      setError('');
      setRetryAt(attempt.retryAt);
      return;
    }
    pending.set(body, attempt);
    const clear = () => { if (pending.get(body) === attempt) pending.delete(body); };
    setBusy(true);
    setError('');
    setErrorDetails(undefined);
    setRetryAt(undefined);
    try {
      await session.request(listPath(session.me.householdId ?? ''), { method: 'POST', body }, attempt.key);
      clear();
      if (mounted.current) navigate('/reminders');
    } catch (failure) {
      const apiFailure = failure instanceof ApiError ? failure : undefined;
      const status = apiFailure?.status;
      if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) clear();
      if (apiFailure?.retryAt !== undefined) {
        attempt.retryAt = Math.max(attempt.retryAt ?? 0, apiFailure.retryAt);
      }
      if (!mounted.current) return;
      setErrorDetails(apiFailure?.details);
      if (attempt.retryAt !== undefined && attempt.retryAt > Date.now()) setRetryAt(attempt.retryAt);
      if (failure instanceof ApiError && failure.field === 'title') setError('TITLE_REQUIRED');
      else if (failure instanceof ApiError && failure.field === 'trigger.scheduledAt') setError('TIME_REQUIRED');
      else setError(failure instanceof ApiError ? failure.code : 'UNAVAILABLE');
      setBusy(false);
    }
  }

  return <section className="panel">
    <h2>{text.add}</h2>
    {(error || retryAt !== undefined) && <p id="form-error" role="alert">
      {error && workErrorText(locale, error, errorDetails)}{error && retryAt !== undefined && ' '}
      {retryAt !== undefined && retryAfterText(locale, retryAt)}
    </p>}
    {error === 'GEOFENCE_CAPACITY_EXCEEDED' && <CapacityAdjustment session={session} locale={locale} details={errorDetails} />}
    <form onSubmit={(event) => void save(event)} noValidate>
      <label>{text.title}<input name="title" required maxLength={200} defaultValue={draft?.title} aria-invalid={error === 'TITLE_REQUIRED' || undefined}
        aria-describedby={error === 'TITLE_REQUIRED' ? 'form-error' : undefined} /></label>
      <label>{text.description}<textarea name="description" maxLength={4000} rows={4} defaultValue={draft?.description} /></label>
      {mode === 'TIME' && <><label>{text.scheduledAt}<input name="scheduledAt" type="datetime-local" required defaultValue={draft?.localTime} aria-invalid={error === 'TIME_REQUIRED' || undefined}
        aria-describedby={error === 'TIME_REQUIRED' ? 'form-error' : 'time-zone'} /></label>
      <small id="time-zone">{zone}</small></>}
      <WorkOptions session={session} locale={locale} mode={mode} setMode={setMode} />
      <div className="form-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? text.loading : text.save}</button>
        <Link className="action" to="/reminders">{text.cancel}</Link>
      </div>
    </form>
  </section>;
}
