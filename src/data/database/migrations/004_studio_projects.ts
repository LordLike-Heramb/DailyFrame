import type { Migration } from './001_initial_schema';

export const studioProjectsMigration: Migration = {
  version: 4,
  name: '004_studio_projects',
  upSql: `
    CREATE TABLE IF NOT EXISTS edit_projects (
      id TEXT PRIMARY KEY NOT NULL,
      photo_id TEXT NOT NULL UNIQUE REFERENCES photos(id) ON DELETE CASCADE,
      params_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collage_projects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT,
      layout_id TEXT NOT NULL,
      params_json TEXT NOT NULL,
      exported_asset_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `,
};
