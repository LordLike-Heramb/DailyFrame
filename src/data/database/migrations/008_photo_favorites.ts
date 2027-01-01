import type { Migration } from './001_initial_schema';

export const photoFavoritesMigration: Migration = {
  version: 8,
  name: '008_photo_favorites',
  upSql: `
    ALTER TABLE photos ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
  `,
};
