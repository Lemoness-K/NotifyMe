import { ApiError } from './api-error.js';
export type NativeAuthSnapshot = { epoch: string; generation: string; revision: string; active: boolean };
export type NativeAuthStatus = { auth: NativeAuthSnapshot; signedIn: boolean; restoreAllowed: boolean };
export type NativeAuthPort = {
  status(options?: { authRef?: string }): Promise<NativeAuthStatus>;
  addListener(event: 'authChanged', callback: (event: { auth: NativeAuthSnapshot }) => void): Promise<{ remove(): Promise<void> }>;
};
export const nativeAuthRef = (auth: NativeAuthSnapshot) => `${auth.epoch}:${auth.revision}`;
type Preparation = { promise: Promise<void>; disposed: boolean; handle?: { remove(): Promise<void> }; removed: boolean };
export class NativeAuthState {
  private state?: { auth: NativeAuthSnapshot; signedIn?: boolean; restoreAllowed?: boolean };
  private preparation?: Preparation;
  private listeners = new Set<() => void>();
  private unavailable = false;
  private endedReference?: string;
  constructor(private readonly port: NativeAuthPort) {}
  private async remove(owner: Preparation) {
    if (!owner.handle || owner.removed) return;
    owner.removed = true;
    try { await owner.handle.remove(); } catch { /* 해제 실패한 옛 callback도 disposed/owner 검사로 현재 상태를 바꾸지 못한다. */ }
  }
  private snapshot(value: unknown): NativeAuthSnapshot {
    const auth = value as Partial<NativeAuthSnapshot> | null;
    if (!auth || typeof auth.epoch !== 'string' || !/^[A-Za-z0-9-]{1,128}$/.test(auth.epoch) ||
        typeof auth.generation !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(auth.generation) ||
        typeof auth.revision !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(auth.revision) || typeof auth.active !== 'boolean') {
      throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    }
    return auth as NativeAuthSnapshot;
  }
  merge(value: unknown, signedIn?: boolean, restoreAllowed?: boolean) {
    if (this.unavailable) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    const auth = this.snapshot(value);
    const before = this.state;
    if (before && auth.epoch !== before.auth.epoch) throw new ApiError('AUTH_ATTEMPT_ENDED');
    if (before && BigInt(auth.revision) < BigInt(before.auth.revision)) return;
    if (before && auth.revision === before.auth.revision &&
        (auth.generation !== before.auth.generation || auth.active !== before.auth.active)) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    const sameIdentity = before?.auth.epoch === auth.epoch && before?.auth.generation === auth.generation && before?.auth.active && auth.active;
    const verified = !auth.active || this.endedReference === nativeAuthRef(auth) ? false : signedIn ?? (sameIdentity ? before.signedIn : undefined);
    this.state = { auth, signedIn: verified, restoreAllowed: verified === true ? restoreAllowed ?? (sameIdentity ? before.restoreAllowed : undefined) : false };
    if (!before || nativeAuthRef(before.auth) !== nativeAuthRef(auth) || before.signedIn !== verified) {
      for (const listener of this.listeners) listener();
    }
  }
  private authoritative(value: NativeAuthStatus) {
    const auth = this.snapshot(value?.auth);
    if (typeof value?.signedIn !== 'boolean' || typeof value?.restoreAllowed !== 'boolean' ||
        value.signedIn && !auth.active || value.restoreAllowed && !value.signedIn) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    return { auth, signedIn: value.signedIn, restoreAllowed: value.restoreAllowed };
  }
  mergeStatus(value: NativeAuthStatus) { const status = this.authoritative(value); this.merge(status.auth, status.signedIn, status.restoreAllowed); }
  async prepare(): Promise<NativeAuthStatus> {
    if (!this.preparation) {
      const owner: Preparation = { promise: Promise.resolve(), disposed: false, removed: false };
      this.preparation = owner;
      const owns = () => !owner.disposed && this.preparation === owner;
      owner.promise = (async () => {
      owner.handle = await this.port.addListener('authChanged', event => {
        if (!owns()) return;
        try { this.merge(event.auth); }
        catch { this.unavailable = true; for (const listener of this.listeners) listener(); }
      });
      if (!owns()) throw new ApiError('AUTH_ATTEMPT_ENDED');
      const initial = await this.port.status();
      if (!owns()) throw new ApiError('AUTH_ATTEMPT_ENDED');
      this.mergeStatus(initial);
    })().catch(async failure => {
      owner.disposed = true;
      await this.remove(owner);
      if (this.preparation === owner) this.preparation = undefined;
      throw failure;
    });
    }
    const owner = this.preparation;
    await owner.promise;
    if (owner.disposed || this.preparation !== owner) throw new ApiError('AUTH_ATTEMPT_ENDED');
    if (!this.state || this.unavailable) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
    return { auth: this.state.auth, signedIn: this.state.signedIn === true, restoreAllowed: this.state.restoreAllowed === true };
  }
  current(reference: string) { return !this.unavailable && this.state?.signedIn === true && nativeAuthRef(this.state.auth) === reference; }
  superseded(reference: string) { return !!this.state?.auth.active && nativeAuthRef(this.state.auth) !== reference; }
  identityCurrent(identity: NativeAuthSnapshot) {
    return !this.unavailable && this.state?.signedIn === true && this.state.auth.active &&
      this.state.auth.epoch === identity.epoch && this.state.auth.generation === identity.generation;
  }
  referenceFor(identity: NativeAuthSnapshot) { return this.identityCurrent(identity) ? nativeAuthRef(this.state!.auth) : undefined; }
  accepts(reference: string, value: unknown) {
    if (nativeAuthRef(this.snapshot(value)) !== reference) throw new ApiError('AUTH_ATTEMPT_ENDED');
  }
  watch(callback: () => void) {
    this.listeners.add(callback);
    void this.prepare().then(() => { if (this.listeners.has(callback)) callback(); }).catch(() => { if (this.listeners.has(callback)) callback(); });
    return () => { this.listeners.delete(callback); this.release(); };
  }
  async verify(reference: string, signedIn = true) {
    await this.prepare();
    let response: NativeAuthStatus;
    try { response = await this.port.status({ authRef: reference }); }
    catch (failure) {
      const value = failure as { code?: string; data?: { body?: { code?: string } } } | null;
      if ((value?.data?.body?.code ?? value?.code) === 'AUTH_ATTEMPT_ENDED') this.end(reference);
      throw failure;
    }
    const latest = this.authoritative(response);
    this.mergeStatus(latest);
    if (nativeAuthRef(latest.auth) !== reference) throw new ApiError('AUTH_ATTEMPT_ENDED');
    if (this.unavailable ||
        !this.state || nativeAuthRef(this.state.auth) !== reference || this.state.signedIn !== signedIn ||
        signedIn && !this.current(reference)) { this.end(reference); throw new ApiError('AUTH_ATTEMPT_ENDED'); }
  }
  private end(reference: string) {
    if (!this.state || nativeAuthRef(this.state.auth) !== reference) return;
    this.endedReference = reference;
    this.state = { ...this.state, signedIn: false, restoreAllowed: false };
    for (const listener of this.listeners) listener();
  }
  release() {
    const owner = this.preparation;
    queueMicrotask(() => {
      if (this.listeners.size || !owner) return;
      owner.disposed = true;
      if (this.preparation === owner) this.preparation = undefined;
      void this.remove(owner);
    });
  }
}
