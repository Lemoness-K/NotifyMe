import type { LoginCredential } from './client.js';
import { ApiError } from './api-error.js';
import type { AuthMutation } from './browser-auth-state.js';
export type ProviderUser = { getIdToken(): Promise<string> };
export type ProviderPort = { setLocal(operation?: AuthMutation): Promise<void>; ready(): Promise<void>; current(): ProviderUser | null;
  signIn(token: string, operation?: AuthMutation): Promise<ProviderUser>; signOut(operation?: AuthMutation): Promise<void>; subscribe(callback: () => void): () => void; usable?(): boolean; identityVersion?(): number };
export class PersistentAuthClient {
  private preparation?: Promise<void>;
  private localReady = false;
  private generation = 0;
  prepared = false;
  constructor(private readonly port: ProviderPort, private readonly coordinateToken: <T>(send: () => Promise<T>, operation?: AuthMutation, check?: () => void) => Promise<T> = send => send()) {}
  prepare(operation: AuthMutation): Promise<void> {
    if (this.preparation) return this.preparation;
    this.preparation = (async () => {
      if (!this.localReady) {
        try {
          await operation.effect(async settled => { await this.port.setLocal(operation); settled(); });
          this.localReady = true;
        } catch { throw new ApiError('AUTH_STORAGE_BLOCKED'); }
      }
      try { await this.port.ready(); }
      catch { this.preparation = undefined; throw new ApiError('AUTH_PROVIDER_UNAVAILABLE'); }
      this.prepared = true;
    })();
    return this.preparation;
  }
  async signIn(token: string, operation: AuthMutation): Promise<LoginCredential> {
    await this.prepare(operation);
    const user = await operation.effect(async settled => {
      try {
        const captured = await this.port.signIn(token, operation);
        this.generation++;
        settled();
        return captured;
      } catch (failure) {
        if ((failure as { sdkSettled?: boolean } | null)?.sdkSettled) settled();
        throw failure;
      }
    });
    return this.credential(user)!;
  }
  subscribe(callback: () => void) { return this.port.subscribe(callback); }
  credential(user = this.port.current()): LoginCredential | undefined {
    if (!user) return;
    const generation = this.generation;
    const externalVersion = this.port.identityVersion?.();
    const identity = () => this.port.current() === user && generation === this.generation && externalVersion === this.port.identityVersion?.();
    const current = () => identity() && this.port.usable?.() !== false;
    return {
      isCurrent: current,
      storageBlocked: () => this.port.usable?.() === false,
      token: async operation => {
        if (this.port.usable?.() === false) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
        if (!current()) throw new ApiError('UNAUTHENTICATED', undefined, 401);
        try {
          const token = await this.coordinateToken(() => user.getIdToken(), operation, () => {
            if (!current()) throw new ApiError('AUTH_ATTEMPT_ENDED');
          });
          if (!current()) throw new ApiError('UNAUTHENTICATED', undefined, 401);
          return token;
        } catch (failure) {
          if (this.port.usable?.() === false) throw new ApiError('AUTH_STORAGE_BLOCKED', undefined, 503);
          if (failure instanceof ApiError) throw failure;
          const code = (failure as { code?: string } | null)?.code;
          if (['auth/user-token-expired', 'auth/user-disabled', 'auth/invalid-user-token'].includes(code ?? '')) {
            throw new ApiError('UNAUTHENTICATED', undefined, 401);
          }
          throw new ApiError('AUTH_PROVIDER_UNAVAILABLE');
        }
      },
      signOut: async operation => { if (identity()) await this.port.signOut(operation); },
    };
  }
}
