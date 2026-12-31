import {
  canRedo,
  canUndo,
  createHistoryStack,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
} from '../HistoryStack';

describe('HistoryStack', () => {
  it('supports push, undo, redo, and reset', () => {
    let stack = createHistoryStack(0);
    expect(canUndo(stack)).toBe(false);
    expect(canRedo(stack)).toBe(false);

    stack = pushHistory(stack, 1);
    stack = pushHistory(stack, 2);
    expect(stack.present).toBe(2);
    expect(canUndo(stack)).toBe(true);
    expect(canRedo(stack)).toBe(false);

    stack = undoHistory(stack);
    expect(stack.present).toBe(1);
    expect(canUndo(stack)).toBe(true);
    expect(canRedo(stack)).toBe(true);

    stack = redoHistory(stack);
    expect(stack.present).toBe(2);
    expect(canRedo(stack)).toBe(false);

    stack = resetHistory(stack, 0);
    expect(stack.present).toBe(0);
    expect(canUndo(stack)).toBe(true);
  });

  it('clears future when pushing after undo', () => {
    let stack = createHistoryStack('a');
    stack = pushHistory(stack, 'b');
    stack = undoHistory(stack);
    expect(canRedo(stack)).toBe(true);

    stack = pushHistory(stack, 'c');
    expect(canRedo(stack)).toBe(false);
    expect(stack.present).toBe('c');
  });
});
