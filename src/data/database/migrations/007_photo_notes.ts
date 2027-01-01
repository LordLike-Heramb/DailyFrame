import type { Migration } from './001_initial_schema';

export const photoNotesMigration: Migration = {
  version: 7,
  name: '007_photo_notes',
  upSql: `
    ALTER TABLE photos ADD COLUMN note TEXT;
    ALTER TABLE photos ADD COLUMN mood TEXT;
  `,
};
