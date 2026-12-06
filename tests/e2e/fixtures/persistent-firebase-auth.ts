// This fixture owns synthetic credentials in its own storage; it is not evidence of real Firebase persistence.
type User = { fixtureToken: string; getIdToken(): Promise<string> };
const key = 'fixture:firebase-token';
const listeners = new Set<() => void>();
const auth: { currentUser: User | null; authStateReady(): Promise<void>; queue<T>(send: () => Promise<T>): Promise<T>;
  _onStorageEvent(): Promise<void>; _startProactiveRefresh(): void; _stopProactiveRefresh(): void } = {
  currentUser: null, authStateReady: async () => { load(); },
  queue: send => send(), _onStorageEvent: async () => load(), _startProactiveRefresh() {}, _stopProactiveRefresh() {},
};
function load() {
  const token = localStorage.getItem(key);
  if (auth.currentUser?.fixtureToken === token) return;
  auth.currentUser = token ? { fixtureToken: token, getIdToken: async () => token } : null;
  listeners.forEach(listener => listener());
}
window.addEventListener('storage', event => { if (event.key === key || event.key === null) load(); });
export const getAuth = () => auth;
export const initializeAuth = () => auth;
export class browserLocalPersistence {
  readonly type = 'LOCAL';
  async _isAvailable() { return true; }
  async _get(name: string) { const value = localStorage.getItem(name); return value === null ? null : JSON.parse(value); }
  async _set(name: string, value: unknown) { localStorage.setItem(name, JSON.stringify(value)); }
  async _remove(name: string) { localStorage.removeItem(name); }
  _addListener() {}
  _removeListener() {}
}
export const setPersistence = async () => {};
export const GoogleAuthProvider = { credential: (token: string) => token };
export async function signInWithCredential(_auth: unknown, google: string) {
  const proofs = (window as Window & { __fixtureProofs?: Map<string, string> }).__fixtureProofs;
  const token = proofs?.get(google);
  if (!token) throw new Error('Fixture proof missing');
  localStorage.setItem(key, token); load();
  return { user: auth.currentUser! };
}
export const signOut = async () => { localStorage.removeItem(key); load(); };
export const onAuthStateChanged = (_auth: unknown, listener: () => void) => {
  listeners.add(listener); queueMicrotask(listener);
  return () => listeners.delete(listener);
};
