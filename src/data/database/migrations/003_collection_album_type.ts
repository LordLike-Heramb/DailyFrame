import type { Migration } from './001_initial_schema';

export const collectionAlbumTypeMigration: Migration = {
  version: 3,
  name: '003_collection_album_type',
  upSql: `
    PRAGMA foreign_keys = OFF;

    CREATE TABLE collections_new (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      collection_type TEXT NOT NULL CHECK (collection_type IN ('album', 'monthly', 'yearly', 'custom')),
      start_date TEXT,
      end_date TEXT,
      timezone_id TEXT NOT NULL,
      cover_photo_id TEXT,
      reminder_enabled INTEGER NOT NULL DEFAULT 0 CHECK (reminder_enabled IN (0, 1)),
      reminder_local_time TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      archived_at TEXT
    );

    INSERT INTO collections_new (
      id, name, description, collection_type, start_date, end_date, timezone_id,
      cover_photo_id, reminder_enabled, reminder_local_time,
      created_at, updated_at, archived_at
    )
    SELECT
      id, name, description, collection_type, start_date, end_date, timezone_id,
      cover_photo_id, reminder_enabled, reminder_local_time,
      created_at, updated_at, archived_at
    FROM collections;

    DROP TABLE collections;
    ALTER TABLE collections_new RENAME TO collections;

    PRAGMA foreign_keys = ON;
  `,
};
