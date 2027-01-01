import type {
  Collection,
  CollectionType,
  CollectionWithStats,
  CreateCollectionInput,
  UpdateCollectionInput,
} from '@/domain/entities/Collection';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import {
  asCollectionId,
  asPhotoId,
  generateId,
  type CollectionId,
  type PhotoId,
} from '@/domain/value-objects/Id';

import type { DatabaseExecutor } from '../types';

interface CollectionRow {
  id: string;
  name: string;
  description: string | null;
  collection_type: CollectionType;
  start_date: string | null;
  end_date: string | null;
  selected_dates?: string | null;
  timezone_id: string;
  cover_photo_id: string | null;
  reminder_enabled: number;
  reminder_local_time: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

interface CollectionWithStatsRow extends CollectionRow {
  photo_count: number;
  cover_relative_path: string | null;
}

function mapRowToCollection(row: CollectionRow): Collection {
  return {
    id: asCollectionId(row.id),
    name: row.name,
    description: row.description ?? null,
    collectionType: row.collection_type,
    startDate: row.start_date,
    endDate: row.end_date,
    selectedDates: row.selected_dates ? (JSON.parse(row.selected_dates) as string[]) : null,
    timezoneId: row.timezone_id,
    coverPhotoId: row.cover_photo_id ? asPhotoId(row.cover_photo_id) : null,
    reminderEnabled: row.reminder_enabled === 1,
    reminderLocalTime: row.reminder_local_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  };
}

export class CollectionRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async create(input: CreateCollectionInput): Promise<Collection> {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new PersistenceError('VALIDATION_ERROR', 'Collection name cannot be empty');
    }

    const now = new Date().toISOString();
    const id = asCollectionId(generateId());
    const description = input.description?.trim() ? input.description.trim() : null;

    await this.db.runAsync(
      `INSERT INTO collections (
        id, name, description, collection_type, start_date, end_date, timezone_id,
        cover_photo_id, reminder_enabled, reminder_local_time,
        created_at, updated_at, archived_at, selected_dates
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, NULL, ?);`,
      [
        id,
        trimmedName,
        description,
        input.collectionType,
        input.startDate ?? null,
        input.endDate ?? null,
        input.timezoneId,
        input.reminderEnabled ? 1 : 0,
        input.reminderLocalTime ?? null,
        now,
        now,
        input.selectedDates?.length ? JSON.stringify(input.selectedDates) : null,
      ],
    );

    const created = await this.findById(id);
    if (!created) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back collection ${id}`);
    }
    return created;
  }

  async findById(id: CollectionId): Promise<Collection | null> {
    const row = await this.db.getFirstAsync<CollectionRow>(
      'SELECT * FROM collections WHERE id = ?;',
      [id],
    );
    return row ? mapRowToCollection(row) : null;
  }

  async listActive(): Promise<Collection[]> {
    const rows = await this.db.getAllAsync<CollectionRow>(
      'SELECT * FROM collections WHERE archived_at IS NULL ORDER BY created_at DESC, id ASC;',
    );
    return rows.map(mapRowToCollection);
  }

  async listWithStats(): Promise<CollectionWithStats[]> {
    const rows = await this.db.getAllAsync<CollectionWithStatsRow>(
      `SELECT c.*,
        (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
        (SELECT m.relative_path FROM photos cp
         JOIN media_assets m ON m.id = cp.original_asset_id
         WHERE cp.id = c.cover_photo_id) AS cover_relative_path
       FROM collections c
       WHERE c.archived_at IS NULL
       ORDER BY c.created_at DESC, c.id ASC;`,
    );
    return rows.map((row) => ({
      ...mapRowToCollection(row),
      photoCount: Number(row.photo_count ?? 0),
      coverRelativePath: row.cover_relative_path ?? null,
    }));
  }

  async update(id: CollectionId, input: UpdateCollectionInput): Promise<Collection> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new PersistenceError('NOT_FOUND', `Collection ${id} not found`);
    }

    const nextName = input.name !== undefined ? input.name.trim() : existing.name;
    if (!nextName) {
      throw new PersistenceError('VALIDATION_ERROR', 'Collection name cannot be empty');
    }

    const nextDescription =
      input.description !== undefined ? input.description?.trim() || null : existing.description;

    const now = new Date().toISOString();
    await this.db.runAsync(
      'UPDATE collections SET name = ?, description = ?, updated_at = ? WHERE id = ?;',
      [nextName, nextDescription, now, id],
    );

    // Dates are only touched when the caller supplies them.
    if (input.startDate !== undefined || input.selectedDates !== undefined) {
      await this.db.runAsync(
        'UPDATE collections SET start_date = ?, end_date = ?, selected_dates = ? WHERE id = ?;',
        [
          input.startDate ?? null,
          input.endDate ?? null,
          input.selectedDates?.length ? JSON.stringify(input.selectedDates) : null,
          id,
        ],
      );
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back collection ${id}`);
    }
    return updated;
  }

  async setCoverPhoto(id: CollectionId, photoId: PhotoId | null): Promise<Collection> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new PersistenceError('NOT_FOUND', `Collection ${id} not found`);
    }

    const now = new Date().toISOString();
    await this.db.runAsync(
      'UPDATE collections SET cover_photo_id = ?, updated_at = ? WHERE id = ?;',
      [photoId, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back collection ${id}`);
    }
    return updated;
  }

  async updateReminder(
    id: CollectionId,
    reminderEnabled: boolean,
    reminderLocalTime: string | null,
  ): Promise<Collection> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new PersistenceError('NOT_FOUND', `Collection ${id} not found`);
    }

    const now = new Date().toISOString();
    await this.db.runAsync(
      'UPDATE collections SET reminder_enabled = ?, reminder_local_time = ?, updated_at = ? WHERE id = ?;',
      [reminderEnabled ? 1 : 0, reminderLocalTime, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back collection ${id}`);
    }
    return updated;
  }

  async deleteById(id: CollectionId): Promise<void> {
    await this.db.runAsync('DELETE FROM collections WHERE id = ?;', [id]);
  }
}
