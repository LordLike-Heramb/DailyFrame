export type SqlBindValue = string | number | null | Uint8Array;

export interface RunResult {
  readonly changes: number;
  readonly lastInsertRowId: number;
}

export interface DatabaseExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: readonly SqlBindValue[]): Promise<RunResult>;
  getFirstAsync<T>(source: string, params?: readonly SqlBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params?: readonly SqlBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
