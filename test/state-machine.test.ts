import { describe, it, expect } from 'vitest';
import { EscrowStateMachine } from '../src/state-machine.js';
import { Hex } from 'viem';

/**
 * Unit tests for {@link EscrowStateMachine}, covering the canonical escrow
 * lifecycle and rejection of illegal state jumps.
 *
 * The happy path exercises the full progression:
 * DRAFT -> FUNDED_LOCKED -> ASSIGNED -> DELIVERED_IN_REVIEW -> COMPLETED_SETTLED.
 */
describe('EscrowStateMachine', () => {
  const taskId: Hex = '0x1111111111111111111111111111111111111111111111111111111111111111';
  const employer: Hex = '0x2222222222222222222222222222222222222222';
  const agent: Hex = '0x3333333333333333333333333333333333333333';

  /**
   * Verifies that a freshly created task starts in DRAFT and can walk the
   * entire lifecycle one valid transition at a time. The final stateHistory
   * length of 4 reflects the four transitions recorded after creation
   * (the initial DRAFT state is not counted as a transition).
   */
  it('progresses happy path through full lifecycle', () => {
    const sm = new EscrowStateMachine();
    sm.createTask({
      taskId,
      employer,
      totalBountyWei: 5000n,
      createdAt: 100,
      deadline: 1000,
    });

    expect(sm.getTask(taskId)?.state).toBe('DRAFT');

    sm.transition(taskId, 'FUNDED_LOCKED');
    expect(sm.getTask(taskId)?.state).toBe('FUNDED_LOCKED');

    sm.transition(taskId, 'ASSIGNED');
    expect(sm.getTask(taskId)?.state).toBe('ASSIGNED');

    sm.transition(taskId, 'DELIVERED_IN_REVIEW');
    expect(sm.getTask(taskId)?.state).toBe('DELIVERED_IN_REVIEW');

    sm.transition(taskId, 'COMPLETED_SETTLED');
    expect(sm.getTask(taskId)?.state).toBe('COMPLETED_SETTLED');
    expect(sm.getTask(taskId)?.stateHistory.length).toBe(4);
  });

  /**
   * Ensures the state machine enforces sequential transitions: a DRAFT task
   * must be funded and delivered before it can settle, so jumping straight
   * to COMPLETED_SETTLED should throw with a descriptive error message.
   */
  it('rejects invalid state transition jumps', () => {
    const sm = new EscrowStateMachine();
    sm.createTask({
      taskId,
      employer,
      totalBountyWei: 5000n,
      createdAt: 100,
      deadline: 1000,
    });

    // Cannot jump from DRAFT directly to COMPLETED_SETTLED
    expect(() => sm.transition(taskId, 'COMPLETED_SETTLED')).toThrow(
      'Invalid state transition from DRAFT to COMPLETED_SETTLED'
    );
  });
});
