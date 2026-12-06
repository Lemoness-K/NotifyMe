export type AuthPhase = 'STARTING' | 'SIGNED_OUT' | 'RESTORING' | 'SIGNING_IN' | 'ACTIVE' | 'RETRYABLE' |
  'REAUTH_REQUIRED' | 'SIGNING_OUT' | 'LOCAL_SIGNED_OUT' | 'STORAGE_BLOCKED' | 'SETUP_PENDING';
export type AuthAttempt = { generation: number; signal: AbortSignal; deadline: number; current(): boolean; remaining(): number };
export type AuthState = { phase: AuthPhase; code?: string; kind?: 'RESTORE' | 'MANUAL_LOGIN'; elapsedMs?: number };
export class AuthCoordinator<T> {
  state: AuthState = { phase: 'STARTING' };
  private generation = 0;
  private controller = new AbortController();
  private flight?: { kind: 'RESTORE' | 'MANUAL_LOGIN'; promise: Promise<T | undefined> };
  private listeners = new Set<(state: AuthState) => void>();
  subscribe(listener: (state: AuthState) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private publish(state: AuthState) { this.state = state; for (const listener of this.listeners) listener(state); }
  run(kind: 'RESTORE' | 'MANUAL_LOGIN', task: (attempt: AuthAttempt) => Promise<T | undefined>): Promise<T | undefined> {
    if (kind === 'RESTORE' && this.flight?.kind === kind) return this.flight.promise;
    this.invalidate(kind === 'RESTORE' ? 'RESTORING' : 'SIGNING_IN');
    const generation = this.generation;
    const controller = this.controller;
    const started = Date.now();
    const deadline = kind === 'RESTORE' ? started + 15_000 : Infinity;
    const current = () => generation === this.generation && !controller.signal.aborted && Date.now() < deadline;
    const attempt: AuthAttempt = { generation, deadline, signal: controller.signal, current,
      remaining: () => Math.max(0, deadline - Date.now()) };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = () => {
      if (generation !== this.generation) return;
      controller.abort();
      this.publish({ phase: 'RETRYABLE', code: 'AUTH_TIMEOUT', kind, elapsedMs: Date.now() - started });
    };
    let taskPromise: Promise<T | undefined>;
    try { taskPromise = task(attempt); } catch (failure) { taskPromise = Promise.reject(failure); }
    const work = taskPromise.then(result => {
      if (generation !== this.generation) return;
      if (Date.now() >= deadline) { expired(); return; }
      if (!current()) return;
      this.publish({ phase: result === undefined ? 'SIGNED_OUT' : 'ACTIVE', kind, elapsedMs: Date.now() - started });
      return result;
    }, failure => {
      if (!current()) { if (generation === this.generation && Date.now() >= deadline) expired(); return; }
      const error = failure as { status?: number; code?: string } | null;
      const code = error?.status === 401 ? 'UNAUTHENTICATED' : error?.code ?? 'UNAVAILABLE';
      this.publish({ phase: code === 'AUTH_STORAGE_BLOCKED' || code === 'AUTH_MUTATION_UNCERTAIN' ? 'STORAGE_BLOCKED' :
        error?.status === 401 ? 'REAUTH_REQUIRED' : 'RETRYABLE', code, kind, elapsedMs: Date.now() - started });
      return undefined;
    });
    let cancel!: () => void;
    const cancelled = new Promise<undefined>(resolve => { cancel = () => resolve(undefined); controller.signal.addEventListener('abort', cancel, { once: true }); });
    const promise = (kind === 'RESTORE' ? Promise.race([work, cancelled, new Promise<undefined>(resolve => {
      timer = setTimeout(() => { expired(); resolve(undefined); }, 15_000);
    })]) : Promise.race([work, cancelled])).finally(() => {
      controller.signal.removeEventListener('abort', cancel);
      if (timer !== undefined) clearTimeout(timer);
      if (this.flight?.promise === promise) this.flight = undefined;
    });
    this.flight = { kind, promise };
    return promise;
  }
  invalidate(phase: AuthPhase = 'SIGNED_OUT') {
    this.generation++; this.controller.abort(); this.controller = new AbortController(); this.flight = undefined;
    this.publish({ phase });
  }
  dispose() { this.invalidate(); this.listeners.clear(); }
}
