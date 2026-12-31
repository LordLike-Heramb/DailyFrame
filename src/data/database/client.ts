import * as SQLite from 'expo-sqlite';

import { runMigrations } from './migrations';
import type { DatabaseExecutor } from './types';

export async function initializeDatabase(
  databaseName = 'dailyframe.db',
): Promise<DatabaseExecutor> {
  const db = await SQLite.openDatabaseAsync(databaseName);
  const executor: DatabaseExecutor = {
    execAsync: (source) => db.execAsync(source),
    runAsync: (source, params = []) => db.runAsync(source, [...params]),
    getFirstAsync: (source, params = []) => db.getFirstAsync(source, [...params]),
    getAllAsync: (source, params = []) => db.getAllAsync(source, [...params]),
    withTransactionAsync: (task) => db.withTransactionAsync(task),
  };

  await runMigrations(executor);
  return executor;
}
