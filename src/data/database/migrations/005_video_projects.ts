import type { Migration } from './001_initial_schema';

export const videoProjectsMigration: Migration = {
  version: 5,
  name: '005_video_projects',
  upSql: `
    CREATE TABLE IF NOT EXISTS video_projects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      project_type TEXT NOT NULL CHECK (project_type IN ('chronological', 'highlight')),
      source_scope_json TEXT NOT NULL,
      config_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('draft', 'ready', 'exporting', 'exported', 'failed')),
      export_progress REAL NOT NULL DEFAULT 0,
      exported_asset_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS video_project_items (
      id TEXT PRIMARY KEY NOT NULL,
      video_project_id TEXT NOT NULL REFERENCES video_projects(id) ON DELETE CASCADE,
      photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      excluded INTEGER NOT NULL DEFAULT 0,
      caption_override TEXT,
      UNIQUE(video_project_id, photo_id)
    );

    CREATE INDEX IF NOT EXISTS idx_video_project_items_project_order
      ON video_project_items(video_project_id, sort_order);
  `,
};
