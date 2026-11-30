// The adapter owns bounded OS operations; this state machine never touches business data.
export async function transition({ plan, store, adapter, clock, resume = false }) {
  let state = store.read();
  const terminal = ['applied', 'applied-cleanup-required', 'rolled-back', 'manual-required'];
  const save = patch => { state = { ...state, ...patch }; store.save(state); };
  if (state) {
    if (state.job !== plan.job || state.from !== plan.from || state.to !== plan.to || state.generation !== plan.generation) throw Error('job or generation mismatch');
    if (state.boot !== clock.boot()) throw Error('boot changed: inspect committed selection');
    if (terminal.includes(state.result)) return state;
    if (!resume || state.resumes >= 1) throw Error('resume limit');
    save({ resumes: state.resumes + 1 });
  } else {
    if (resume) throw Error('no job to resume');
    await adapter.preflight(plan);
    state = { ...plan, boot: clock.boot(), t0: clock.now(), result: 'running', phase: 'candidate', candidateAttempts: 1, recoveryAttempts: 0, resumes: 0, commandMs: 0, probeMs: 0 };
    store.save(state);
  }
  async function act(name, release, budget, probe = false) {
    const start = clock.now(), key = probe ? 'probeMs' : 'commandMs';
    const cap = probe ? (state.phase === 'candidate' ? 60_000 : 120_000) : (state.phase === 'candidate' ? 30_000 : 60_000);
    const phaseEnd = state.phase === 'candidate' ? state.t0 + 90_000 : state.recoveryEnd;
    const deadline = Math.min(state.t0 + 270_000, phaseEnd, start + Math.min(budget, cap - state[key]));
    if (start >= deadline) throw Error('deadline');
    save({ operation: name, operationStarted: true });
    try { await adapter.action(name, release, { deadline, remaining: () => Math.max(0, deadline - clock.now()) }); }
    finally { save({ [key]: state[key] + Math.max(0, clock.now() - start) }); }
    if (clock.now() > deadline) throw Error('deadline');
    save({ operationStarted: false });
  }
  async function recovery() {
    if (!state.recoveryAttempts) save({ phase: 'recovery', recoveryAttempts: 1, recoveryEnd: Math.min(clock.now() + 180_000, state.t0 + 270_000), commandMs: 0, probeMs: 0 });
    try {
      // Cancellation must settle the old jobs before any A configuration/start.
      await act('cancel', plan.to, 60_000);
      await act('restore', plan.from, 60_000);
      await act('verifyRecovery', plan.from, 120_000, true);
      save({ result: 'rolled-back', cleanupRequired: true, finished: clock.now() });
    } catch { save({ result: 'manual-required', error: 'recovery-or-deadline-failed', recoveryFailureOperation: state.operation, finished: clock.now() }); }
  }
  if (resume) {
    if (state.candidateVerified && await adapter.selected() === plan.to) {
      try {
        const deadline = state.t0 + 300_000;
        if (clock.now() > deadline) throw Error('deadline');
        await adapter.action('verifyCandidate', plan.to, { deadline, remaining: () => Math.max(0, deadline - clock.now()) });
        if (clock.now() > deadline) throw Error('deadline');
        save({ result: 'applied', cleanupRequired: true, finished: clock.now() });
        try { await adapter.action('cleanup', plan.to, { deadline, remaining: () => Math.max(0, deadline - clock.now()) }); save({ cleanupRequired: false }); }
        catch { save({ result: 'applied-cleanup-required' }); }
      } catch { save({ result: 'manual-required', error: 'committed-state-unverified', finished: clock.now() }); }
    }
    else {
      await recovery();
      if (state.result === 'rolled-back') {
        try {
          await adapter.action('cleanup', plan.from, { deadline: state.t0 + 300_000, remaining: () => Math.max(0, state.t0 + 300_000 - clock.now()) });
          save({ cleanupRequired: false });
        } catch { save({ cleanupRequired: true }); }
      }
    }
    return state;
  }
  try {
    await act('maintenance', plan.to, 8_000);
    await act('candidateApp', plan.to, 8_000);
    await act('verifyApp', plan.to, 60_000, true);
    await act('candidateProxy', plan.to, 8_000);
    await act('verifyCandidate', plan.to, 60_000, true);
    save({ candidateVerified: true, operation: 'commit', operationStarted: true });
    if (clock.now() > state.t0 + 90_000) throw Error('deadline');
    await adapter.commit(plan.to);
    if (clock.now() > state.t0 + 300_000) throw Error('deadline');
    save({ result: 'applied', cleanupRequired: true, operationStarted: false, finished: clock.now() });
  } catch (error) {
    save({ candidateFailureOperation: state.operation, candidateError: /^(?:command |action |readiness |maintenance )?deadline$/.test(error?.message ?? '') ? 'candidate-deadline' : 'candidate-action-failed' });
    await recovery();
  }
  if (state.result === 'applied' || state.result === 'rolled-back') {
    try { await adapter.action('cleanup', state.result === 'applied' ? plan.to : plan.from, { deadline: state.t0 + 300_000, remaining: () => Math.max(0, state.t0 + 300_000 - clock.now()) }); save({ cleanupRequired: false }); }
    catch { if (state.result === 'applied') save({ result: 'applied-cleanup-required' }); else save({ cleanupRequired: true }); }
  }
  return state;
}
