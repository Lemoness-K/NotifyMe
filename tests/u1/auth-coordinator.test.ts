import { afterEach, expect, it, vi } from 'vitest';
import { AuthCoordinator } from '../../src/web/auth-coordinator.js';
const deferred = <T>() => {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
afterEach(() => vi.useRealTimers());

it('coalesces duplicate restore work into one attempt', async () => {
  const coordinator = new AuthCoordinator<string>();
  const pending = deferred<string>();
  const task = vi.fn(() => pending.promise);
  const one = coordinator.run('RESTORE', task);
  const two = coordinator.run('RESTORE', task);
  expect(task).toHaveBeenCalledTimes(1);
  expect(two).toBe(one);
  pending.resolve('verified');
  expect(await one).toBe('verified');
  expect(coordinator.state.phase).toBe('ACTIVE');
});

it('shares one fifteen-second budget across provider and profile work', async () => {
  vi.useFakeTimers();
  const coordinator = new AuthCoordinator<string>();
  let budget = 0;
  const pending = coordinator.run('RESTORE', async attempt => {
    await new Promise(resolve => setTimeout(resolve, 9000));
    budget = attempt.remaining();
    await new Promise(resolve => setTimeout(resolve, 7000));
    return 'late';
  });
  await vi.advanceTimersByTimeAsync(9000);
  expect(budget).toBe(6000);
  await vi.advanceTimersByTimeAsync(6000);
  expect(coordinator.state.phase).toBe('RETRYABLE');
  expect(await pending).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1000);
  expect(coordinator.state.phase).toBe('RETRYABLE');
});

it.each(['success', '401'])('discards old %s after logout', async outcome => {
  const coordinator = new AuthCoordinator<string>();
  const pending = deferred<string>();
  const promise = coordinator.run('RESTORE', () => pending.promise);
  coordinator.invalidate('LOCAL_SIGNED_OUT');
  if (outcome === 'success') pending.resolve('old'); else pending.reject({ status: 401 });
  expect(await promise).toBeUndefined();
  expect(coordinator.state.phase).toBe('LOCAL_SIGNED_OUT');
});

it('keeps a new account active when an old attempt fails', async () => {
  const coordinator = new AuthCoordinator<string>();
  const old = deferred<string>();
  const pending = coordinator.run('RESTORE', () => old.promise);
  await coordinator.run('MANUAL_LOGIN', async () => 'new');
  old.reject({ status: 401 });
  expect(await pending).toBeUndefined();
  expect(coordinator.state.phase).toBe('ACTIVE');
});

it('distinguishes retryable failures from definitive credentials and allows one explicit retry', async () => {
  const coordinator = new AuthCoordinator<string>();
  await coordinator.run('RESTORE', async () => { throw { status: 503 }; });
  expect(coordinator.state.phase).toBe('RETRYABLE');
  await coordinator.run('RESTORE', async () => { throw { status: 401 }; });
  expect(coordinator.state.phase).toBe('REAUTH_REQUIRED');
  await coordinator.run('RESTORE', async () => 'verified');
  expect(coordinator.state.phase).toBe('ACTIVE');
});

it('invalidates pending writes and ignores unmounted completion', async () => {
  const coordinator = new AuthCoordinator<string>();
  let captured!: { current(): boolean; signal: AbortSignal };
  const pending = deferred<string>();
  const result = coordinator.run('RESTORE', attempt => { captured = attempt; return pending.promise; });
  coordinator.dispose();
  expect(captured.signal.aborted).toBe(true);
  expect(captured.current()).toBe(false);
  pending.resolve('old');
  expect(await result).toBeUndefined();
});

it('rechecks an elapsed deadline when execution resumes', async () => {
  vi.useFakeTimers();
  const coordinator = new AuthCoordinator<string>();
  const pending = deferred<string>();
  const result = coordinator.run('RESTORE', () => pending.promise);
  vi.setSystemTime(Date.now() + 16_000);
  pending.resolve('late');
  expect(await result).toBeUndefined();
  expect(coordinator.state.phase).toBe('RETRYABLE');
});
