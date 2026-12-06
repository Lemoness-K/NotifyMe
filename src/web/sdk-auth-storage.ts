import type { AuthMutation } from './browser-auth-state.js';
import { ApiError } from './api-error.js';
export type SdkPersistence = { readonly type: 'LOCAL'; _isAvailable(): Promise<boolean>; _get(key: string): Promise<unknown>;
  _set(key: string, value: unknown): Promise<void>; _remove(key: string): Promise<void>;
  _addListener(key: string, listener: (value: unknown) => void): void; _removeListener(key: string, listener: (value: unknown) => void): void };
type SdkQueue = { queue<T>(send: () => Promise<T>): Promise<T>; _onStorageEvent(): Promise<void>;
  _startProactiveRefresh(): void; _stopProactiveRefresh(): void; currentUser?: { uid: string } | null };
export class SdkPersistenceGate {
  private permit?: { operation: AuthMutation; uncertain: boolean; pending: number; token?: boolean };
  private queueDepth = 0;
  private queueOwner?: typeof this.permit;
  private notificationDepth = 0;
  private notifications = new Set<() => void>();
  private currentIdentity?: () => string | null;
  constructor(private readonly begin: () => Promise<AuthMutation>, private readonly invalidated: () => void,
    private readonly identityChanged: () => void = () => {}) {}
  notify(callback: () => void, deleted = false) {
    // Only a null-user notification originating in this token's owned SDK queue may wait for settlement.
    if (deleted && this.permit?.token && this.queueDepth && this.queueOwner === this.permit) this.notifications.add(callback);
    else callback();
  }
  private flushNotifications() {
    if (this.notificationDepth) return;
    const callbacks = [...this.notifications]; this.notifications.clear();
    for (const callback of callbacks) callback();
  }
  persistence(base: SdkPersistence): SdkPersistence {
    if (!base || base.type !== 'LOCAL' || ['_get', '_set', '_remove', '_addListener', '_removeListener', '_isAvailable'].some(key => typeof (base as unknown as Record<string, unknown>)[key] !== 'function')) throw new ApiError('AUTH_STORAGE_BLOCKED');
    const write = async (key: string, value: unknown, remove: boolean) => {
      const permit = this.permit;
      const queueOwner = this.queueDepth ? this.queueOwner : permit;
      // SDK storage-event replication often persists the already durable value. It needs no write or new lease.
      let previous: unknown;
      try { previous = await base._get(key); }
      catch (failure) { this.invalidated(); throw failure; }
      if (remove ? previous == null : JSON.stringify(previous) === JSON.stringify(value)) return;
      if (!permit || this.permit !== permit || queueOwner !== permit || this.queueDepth && this.queueOwner !== permit) { this.invalidated(); throw new ApiError('AUTH_STORAGE_BLOCKED'); }
      permit.operation.check?.();
      permit.pending++;
      try { if (remove) await base._remove(key); else await base._set(key, value); }
      catch (failure) { permit.uncertain = true; this.invalidated(); throw failure; }
      finally { permit.pending--; }
    };
    return { type: 'LOCAL', _isAvailable: () => base._isAvailable(), _get: key => base._get(key),
      _set: (key, value) => write(key, value, false), _remove: key => write(key, null, true),
      _addListener: (key, listener) => {
        const wrapped = (value: unknown) => {
          const uid = (value as { uid?: string } | null)?.uid ?? null;
          // Observe external identity changes before waiting for the SDK queue or Web Lock.
          if (this.currentIdentity && uid !== this.currentIdentity()) this.identityChanged();
          listener(value);
        };
        this.listenerWrappers.set(listener, wrapped);
        base._addListener(key, wrapped);
      },
      _removeListener: (key, listener) => { const wrapped = this.listenerWrappers.get(listener) ?? listener; this.listenerWrappers.delete(listener); base._removeListener(key, wrapped); } };
  }
  private listenerWrappers = new Map<(value: unknown) => void, (value: unknown) => void>();
  bind(auth: unknown) {
    const sdk = auth as SdkQueue;
    if (['queue', '_onStorageEvent', '_startProactiveRefresh', '_stopProactiveRefresh'].some(key => typeof (sdk as unknown as Record<string, unknown>)[key] !== 'function')) throw new ApiError('AUTH_STORAGE_BLOCKED');
    this.currentIdentity = () => sdk.currentUser?.uid ?? null;
    const queue = sdk.queue.bind(sdk);
    sdk.queue = <T>(send: () => Promise<T>) => {
      // Bind authority when work enters the SDK queue; an old callback cannot borrow a later lease.
      const owner = this.permit;
      return queue(async () => {
        const previous = this.queueOwner;
        this.queueOwner = owner; this.queueDepth++;
        try { return await send(); }
        finally { this.queueDepth--; this.queueOwner = previous; }
      });
    };
    const storageEvent = sdk._onStorageEvent.bind(sdk);
    // Acquire outside the SDK queue, before its listener may enqueue work. This avoids SDK-queue/Web-Lock inversion.
    sdk._onStorageEvent = () => this.token(storageEvent).catch(() => { this.invalidated(); });
    // No other Firebase service/token-listener is supported by this auth-only client. Disable autonomous refresh.
    sdk._stopProactiveRefresh();
    sdk._startProactiveRefresh = () => { sdk._stopProactiveRefresh(); this.invalidated(); };
  }
  async permitted<T>(send: () => Promise<T>, operation: AuthMutation): Promise<T> {
    if (this.permit) throw new ApiError('AUTH_STORAGE_BLOCKED');
    operation.check?.();
    const permit = { operation, uncertain: false, pending: 0 };
    this.permit = permit;
    this.notificationDepth++;
    try { return await send(); }
    catch (failure) {
      if (!permit.uncertain && permit.pending === 0 && failure && typeof failure === 'object') Object.assign(failure, { sdkSettled: true });
      throw failure;
    }
    finally { this.permit = undefined; this.notificationDepth--; this.flushNotifications(); }
  }
  async token<T>(send: () => Promise<T>, operation?: AuthMutation, check = () => {}): Promise<T> {
    const owned = operation ?? await this.begin();
    this.notificationDepth++;
    try {
      check();
      return await owned.effect(async settled => {
        const permit = { operation: owned, uncertain: false, pending: 0, token: true };
        if (this.permit) throw new ApiError('AUTH_STORAGE_BLOCKED');
        this.permit = permit;
        try { check(); return await send(); }
        finally {
          this.permit = undefined;
          // Awaited SDK network/invalid-user failures are known completed calls. Failed disk writes remain ambiguous.
          if (!permit.uncertain && permit.pending === 0) settled();
        }
      });
    } finally {
      try { if (!operation) owned.finish(); }
      finally { this.notificationDepth--; this.flushNotifications(); }
    }
  }
}
