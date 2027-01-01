import type { Migration } from './001_initial_schema';

export const photoTagsMigration: Migration = {
  version: 9,
  name: '009_photo_tags',
  upSql: `
    ALTER TABLE photos ADD COLUMN tags TEXT;
  `,
};
