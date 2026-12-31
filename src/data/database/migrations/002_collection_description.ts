import type { Migration } from './001_initial_schema';

export const collectionDescriptionMigration: Migration = {
  version: 2,
  name: '002_collection_description',
  upSql: `
    ALTER TABLE collections ADD COLUMN description TEXT;
  `,
};
