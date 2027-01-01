import type { Migration } from './001_initial_schema';

export const collectionSelectedDatesMigration: Migration = {
  version: 6,
  name: '006_collection_selected_dates',
  upSql: `
    ALTER TABLE collections ADD COLUMN selected_dates TEXT;
  `,
};
