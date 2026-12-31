export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly upSql: string;
}

export const initialSchemaMigration: Migration = {
  version: 1,
  name: '001_initial_schema',
  upSql: `
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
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

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY NOT NULL,
      relative_path TEXT NOT NULL UNIQUE,
      media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
      role TEXT NOT NULL CHECK (role IN ('original', 'thumbnail', 'edited', 'collage', 'video', 'proxy')),
      mime_type TEXT NOT NULL,
      byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
      checksum TEXT,
      width INTEGER,
      height INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY NOT NULL,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      original_asset_id TEXT NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
      assigned_local_date TEXT NOT NULL,
      captured_at_utc TEXT,
      capture_timezone_offset_minutes INTEGER,
      import_source TEXT NOT NULL CHECK (import_source IN ('camera', 'gallery', 'restore')),
      width INTEGER,
      height INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_photos_collection_date
      ON photos(collection_id, assigned_local_date);

    CREATE INDEX IF NOT EXISTS idx_photos_collection_captured
      ON photos(collection_id, captured_at_utc, created_at, id);
  `,
};
