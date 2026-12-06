export const journalKey = 'notify-me-auth-operation-v1';
export const logoutPrefix = 'notify-me-logout-v1:';
export type AuthStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;
export type AuthLocks = { request<T>(name: string, callback: () => Promise<T>): Promise<T> };
export type AuthMutation = { effect<T>(send: (headers: () => void) => Promise<T>, deletion?: boolean): Promise<T>;
  cleanup<T>(send: () => Promise<T>): Promise<T>; finish(): void; check?(): void };
export class AuthStorageError extends Error {
  constructor(readonly code: 'AUTH_STORAGE_BLOCKED' | 'AUTH_MUTATION_UNCERTAIN' | 'AUTH_ATTEMPT_ENDED') { super(code); }
}
type Journal = { version: 1; operationId: string; kind: 'LOGIN' | 'LOGOUT' | 'SDK'; phase: 'SETTLED' | 'UNSETTLED' };
const failure = () => new AuthStorageError('AUTH_STORAGE_BLOCKED');
export class BrowserAuthState {
  constructor(private readonly storage?: AuthStorage, private readonly locks?: AuthLocks) {}
  private readJournal(): Journal | undefined {
    let raw: string | null;
    try { if (!this.storage) throw failure(); raw = this.storage.getItem(journalKey); } catch { throw failure(); }
    if (raw === null) return;
    let value: Partial<Journal>;
    try { value = JSON.parse(raw); } catch { throw new AuthStorageError('AUTH_MUTATION_UNCERTAIN'); }
    if (!value || value.version !== 1 || typeof value.operationId !== 'string' || !value.operationId ||
      !['LOGIN', 'LOGOUT', 'SDK'].includes(value.kind ?? '') || !['SETTLED', 'UNSETTLED'].includes(value.phase ?? '')) {
      throw new AuthStorageError('AUTH_MUTATION_UNCERTAIN');
    }
    return value as Journal;
  }
  private write(record: Journal) {
    const value = JSON.stringify(record);
    try {
      if (!this.storage) throw failure();
      this.storage.setItem(journalKey, value);
      if (this.storage.getItem(journalKey) !== value) throw failure();
    } catch { throw failure(); }
  }
  private removeJournal() {
    try {
      if (!this.storage) throw failure();
      this.storage.removeItem(journalKey);
      if (this.storage.getItem(journalKey) !== null) throw failure();
    } catch { throw failure(); }
  }
  private recoverSettled() {
    const previous = this.readJournal();
    if (previous?.phase === 'UNSETTLED') throw new AuthStorageError('AUTH_MUTATION_UNCERTAIN');
    // Only the exclusive lock plus a persisted completed boundary proves that a lost owner cannot send more work.
    if (previous) this.removeJournal();
  }
  async idle() {
    if (!this.locks || !this.storage) throw failure();
    await this.locks.request(journalKey, async () => { this.recoverSettled(); });
  }
  async begin(kind: 'LOGIN' | 'LOGOUT' | 'SDK'): Promise<AuthMutation> {
    if (!this.locks || !this.storage) throw failure();
    const captured = new Set(this.logoutKeys());
    return new Promise<AuthMutation>((resolve, reject) => {
      void this.locks!.request(journalKey, async () => {
        this.recoverSettled();
        const record: Journal = { version: 1, operationId: crypto.randomUUID(), kind, phase: 'SETTLED' };
        this.write(record);
        let release!: () => void;
        const done = new Promise<void>(yes => { release = yes; });
        let active = true, running = false;
        const owns = () => active && this.readJournal()?.operationId === record.operationId;
        resolve({
          check: () => {
            if (!owns() || kind !== 'LOGOUT' && this.logoutKeys().some(key => !captured.has(key))) throw new AuthStorageError('AUTH_ATTEMPT_ENDED');
          },
          cleanup: async send => {
            if (!owns() || running) throw new AuthStorageError('AUTH_ATTEMPT_ENDED');
            const previous = this.readJournal()!.phase;
            running = true;
            record.phase = 'UNSETTLED';
            try {
              this.write(record);
              const result = await send();
              if (previous === 'SETTLED' && owns()) { record.phase = 'SETTLED'; this.write(record); }
              return result;
            } finally { running = false; }
          },
          effect: async (send, deletion = false) => {
            if (!owns() || running || (kind !== 'LOGOUT' && this.logoutKeys().some(key => !captured.has(key)))) {
              throw new AuthStorageError('AUTH_ATTEMPT_ENDED');
            }
            const previous = this.readJournal()!.phase;
            if (previous !== 'SETTLED' && !deletion) throw new AuthStorageError('AUTH_MUTATION_UNCERTAIN');
            running = true;
            record.phase = 'UNSETTLED';
            try {
              this.write(record);
              return await send(() => {
                if (!owns()) return;
                if (previous !== 'SETTLED') return;
                record.phase = 'SETTLED';
                this.write(record);
              });
            } finally { running = false; }
          },
          finish: () => {
            if (!active) return;
            try {
              if (owns() && !running && this.readJournal()?.phase === 'SETTLED') this.removeJournal();
            } finally { active = false; release(); }
          },
        });
        await done;
      }).catch(reject);
    });
  }
  logoutKeys(): string[] {
    try {
      if (!this.storage) throw failure();
      const result: string[] = [];
      for (let index = 0; index < this.storage.length; index++) {
        const key = this.storage.key(index);
        if (key?.startsWith(logoutPrefix)) {
          if (this.storage.getItem(key) !== '1') throw failure();
          result.push(key);
        }
      }
      return result;
    } catch { throw failure(); }
  }
  markLogout(): boolean {
    try {
      if (!this.storage) return false;
      const key = logoutPrefix + crypto.randomUUID();
      this.storage.setItem(key, '1');
      return this.storage.getItem(key) === '1';
    } catch { return false; }
  }
  completeLogin(captured: string[]): boolean {
    try {
      if (!this.storage) throw failure();
      for (const key of captured) {
        if (!key.startsWith(logoutPrefix)) throw failure();
        this.storage.removeItem(key);
        if (this.storage.getItem(key) !== null) throw failure();
      }
      return this.logoutKeys().length === 0;
    } catch { throw failure(); }
  }
  async clearProvider(send: (operation?: AuthMutation) => Promise<void>, checkCurrent: () => void = () => {}): Promise<void> {
    const deletion: AuthMutation = { check: checkCurrent, effect: callback => callback(() => {}), cleanup: callback => callback(), finish: () => {} };
    const clear = async () => {
      checkCurrent();
      let old: Journal | undefined;
      try { old = this.readJournal(); } catch { await send(deletion); return; }
      if (old?.phase === 'UNSETTLED') { await send(deletion); return; }
      const record: Journal = { version: 1, operationId: crypto.randomUUID(), kind: 'SDK', phase: 'UNSETTLED' };
      try { this.write(record); } catch { await send(deletion); return; }
      await send(deletion);
      record.phase = 'SETTLED'; this.write(record); this.removeJournal();
    };
    // Credential deletion remains worth attempting when coordination storage is unavailable; issuance never uses this path.
    if (this.locks) await this.locks.request(journalKey, clear);
    else { checkCurrent(); await send(deletion); }
  }
}

export function browserAuthState() {
  try { return new BrowserAuthState(window.localStorage, navigator.locks); }
  catch { return new BrowserAuthState(); }
}
