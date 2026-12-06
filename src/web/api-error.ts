export class ApiError extends Error {
  constructor(readonly code: string, readonly field?: string, readonly status?: number,
    readonly retryAt?: number, readonly details?: Record<string, unknown>) { super(code); }
}
