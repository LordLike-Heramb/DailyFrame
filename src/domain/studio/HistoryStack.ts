export interface HistoryStack<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
}

export function createHistoryStack<T>(initialPresent: T): HistoryStack<T> {
  return {
    past: [],
    present: initialPresent,
    future: [],
  };
}

export function canUndo<T>(stack: HistoryStack<T>): boolean {
  return stack.past.length > 0;
}

export function canRedo<T>(stack: HistoryStack<T>): boolean {
  return stack.future.length > 0;
}

export function pushHistory<T>(
  stack: HistoryStack<T>,
  nextPresent: T,
  maxHistory = 50,
): HistoryStack<T> {
  if (Object.is(stack.present, nextPresent)) {
    return stack;
  }
  const nextPast = [...stack.past, stack.present];
  const trimmedPast =
    nextPast.length > maxHistory ? nextPast.slice(nextPast.length - maxHistory) : nextPast;
  return {
    past: trimmedPast,
    present: nextPresent,
    future: [],
  };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) {
    return stack;
  }
  const previous = stack.past[stack.past.length - 1]!;
  const newPast = stack.past.slice(0, stack.past.length - 1);
  return {
    past: newPast,
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) {
    return stack;
  }
  const next = stack.future[0]!;
  const newFuture = stack.future.slice(1);
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: newFuture,
  };
}

export function resetHistory<T>(stack: HistoryStack<T>, defaultPresent: T): HistoryStack<T> {
  return pushHistory(stack, defaultPresent);
}
