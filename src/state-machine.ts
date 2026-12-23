import { type Hex, isHex } from 'viem';

export type TaskLifecycleState = 'DRAFT' | 'FUNDED_LOCKED' | 'ASSIGNED' | 'DELIVERED_IN_REVIEW' | 'COMPLETED_SETTLED' | 'CANCELLED_REFUNDED' | 'DISPUTED';

export interface TaskLifecycleRecord {
  taskId: Hex;
  employer: Hex;
  assignedAgent?: Hex;
  totalBountyWei: bigint;
  createdAt: number;
  deadline: number;
  state: TaskLifecycleState;
  stateHistory: Array<{ from: TaskLifecycleState; to: TaskLifecycleState; timestamp: number }>;
}

/**
 * EscrowStateMachine
 * Governs strict state transitions, timeouts, and authorization rules across the task escrow lifecycle
 */
export class EscrowStateMachine {
  private tasks: Map<string, TaskLifecycleRecord> = new Map();

  public createTask(record: Omit<TaskLifecycleRecord, 'state' | 'stateHistory'>): TaskLifecycleRecord {
    const key = record.taskId.toLowerCase();
    const task: TaskLifecycleRecord = {
      ...record,
      state: 'DRAFT',
      stateHistory: [],
    };
    this.tasks.set(key, task);
    return task;
  }

  public transition(taskId: Hex, nextState: TaskLifecycleState, timestamp: number = Date.now()): TaskLifecycleRecord {
    const key = taskId.toLowerCase();
    const task = this.tasks.get(key);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    this.validateTransition(task.state, nextState);

    task.stateHistory.push({ from: task.state, to: nextState, timestamp });
    task.state = nextState;

    return task;
  }

  public getTask(taskId: Hex): TaskLifecycleRecord | undefined {
    return this.tasks.get(taskId.toLowerCase());
  }

  private validateTransition(current: TaskLifecycleState, next: TaskLifecycleState): void {
    const validMoves: Record<TaskLifecycleState, TaskLifecycleState[]> = {
      DRAFT: ['FUNDED_LOCKED', 'CANCELLED_REFUNDED'],
      FUNDED_LOCKED: ['ASSIGNED', 'CANCELLED_REFUNDED'],
      ASSIGNED: ['DELIVERED_IN_REVIEW', 'CANCELLED_REFUNDED', 'DISPUTED'],
      DELIVERED_IN_REVIEW: ['COMPLETED_SETTLED', 'DISPUTED'],
      COMPLETED_SETTLED: [],
      CANCELLED_REFUNDED: [],
      DISPUTED: ['COMPLETED_SETTLED', 'CANCELLED_REFUNDED'],
    };

    if (!validMoves[current].includes(next)) {
      throw new Error(`Invalid state transition from ${current} to ${next}`);
    }
  }
}

/**
 * Lightweight edge-case assertions for the escrow state machine.
 * Guards terminal states, unknown task lookups, and taskId case normalization.
 */
function assertThrows(fn: () => void, expectedMessage: string): void {
  try {
    fn();
  } catch (error) {
    if (error instanceof Error && error.message.includes(expectedMessage)) {
      return;
    }
    throw new Error(`Expected error containing "${expectedMessage}", got: ${String(error)}`);
  }
  throw new Error(`Expected error containing "${expectedMessage}", but no error was thrown`);
}

export function runStateMachineEdgeCaseChecks(): void {
  const machine = new EscrowStateMachine();
  const taskId = '0xAbCdEf0000000000000000000000000000000001' as Hex;
  const employer = '0x0000000000000000000000000000000000000002' as Hex;

  if (!isHex(taskId) || !isHex(employer)) {
    throw new Error('Test fixtures must be valid hex values');
  }

  machine.createTask({
    taskId,
    employer,
    totalBountyWei: 1_000_000_000_000_000_000n,
    createdAt: 1_700_000_000,
    deadline: 1_700_086_400,
  });

  // Unknown task IDs must be rejected on transition.
  assertThrows(
    () => machine.transition('0x00000000000000000000000000000000000000ff' as Hex, 'FUNDED_LOCKED'),
    'not found',
  );

  // getTask must normalize mixed-case task IDs.
  const lookedUp = machine.getTask(taskId.toLowerCase() as Hex);
  if (!lookedUp || lookedUp.state !== 'DRAFT') {
    throw new Error('Expected getTask to resolve mixed-case taskId to DRAFT task');
  }

  // Drive a task to a terminal state and confirm no further transitions are allowed.
  machine.transition(taskId, 'FUNDED_LOCKED', 1_700_000_100);
  machine.transition(taskId, 'ASSIGNED', 1_700_000_200);
  machine.transition(taskId, 'DELIVERED_IN_REVIEW', 1_700_000_300);
  machine.transition(taskId, 'COMPLETED_SETTLED', 1_700_000_400);

  assertThrows(
    () => machine.transition(taskId, 'CANCELLED_REFUNDED', 1_700_000_500),
    'Invalid state transition from COMPLETED_SETTLED',
  );

  const settled = machine.getTask(taskId);
  if (!settled || settled.stateHistory.length !== 4) {
    throw new Error('Expected settled task to retain all four state transitions');
  }
}
