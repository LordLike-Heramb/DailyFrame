import type { DatabaseExecutor } from '../types';
import { initialSchemaMigration, type Migration } from './001_initial_schema';
import { collectionDescriptionMigration } from './002_collection_description';
import { collectionAlbumTypeMigration } from './003_collection_album_type';
import { studioProjectsMigration } from './004_studio_projects';
import { videoProjectsMigration } from './005_video_projects';

const MIGRATIONS: readonly Migration[] = [
  initialSchemaMigration,
  collectionDescriptionMigration,
  collectionAlbumTypeMigration,
  studioProjectsMigration,
  videoProjectsMigration,
];

export async function runMigrations(
  db: DatabaseExecutor,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<number[]> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC;',
  );
  const appliedVersions = new Set(appliedRows.map((row) => row.version));
  const newlyApplied: number[] = [];

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.upSql);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);',
        [migration.version, migration.name, new Date().toISOString()],
      );
    });

    newlyApplied.push(migration.version);
  }

  return newlyApplied;
}
