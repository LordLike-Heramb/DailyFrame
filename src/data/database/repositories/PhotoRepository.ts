import {
  sortPhotosChronologically,
  type CreatePhotoInput,
  type ImportSource,
  type MediaAsset,
  type MediaRole,
  type Photo,
} from '@/domain/entities/Photo';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import {
  asCollectionId,
  asMediaAssetId,
  asPhotoId,
  generateId,
  type CollectionId,
  type MediaAssetId,
  type PhotoId,
} from '@/domain/value-objects/Id';
import {
  assertNotFutureLocalDate,
  parseLocalDate,
  type LocalDate,
} from '@/domain/value-objects/LocalDate';

import type { DatabaseExecutor } from '../types';

interface MediaAssetRow {
  id: string;
  relative_path: string;
  media_type: 'image' | 'video';
  role: MediaRole;
  mime_type: string;
  byte_size: number;
  checksum: string | null;
  width: number | null;
  height: number | null;
  created_at: string;
}

interface PhotoRow {
  id: string;
  collection_id: string;
  original_asset_id: string;
  assigned_local_date: string;
  captured_at_utc: string | null;
  capture_timezone_offset_minutes: number | null;
  import_source: ImportSource;
  width: number | null;
  height: number | null;
  created_at: string;
  updated_at: string;
}

function mapRowToMediaAsset(row: MediaAssetRow): MediaAsset {
  return {
    id: asMediaAssetId(row.id),
    relativePath: row.relative_path,
    mediaType: row.media_type,
    role: row.role,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    checksum: row.checksum,
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
  };
}

function mapRowToPhoto(row: PhotoRow): Photo {
  return {
    id: asPhotoId(row.id),
    collectionId: asCollectionId(row.collection_id),
    originalAssetId: asMediaAssetId(row.original_asset_id),
    assignedLocalDate: parseLocalDate(row.assigned_local_date),
    capturedAtUtc: row.captured_at_utc,
    captureTimezoneOffsetMinutes: row.capture_timezone_offset_minutes,
    importSource: row.import_source,
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface CreateMediaAssetInput {
  readonly relativePath: string;
  readonly mediaType: 'image' | 'video';
  readonly role: MediaRole;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly checksum?: string | null;
  readonly width?: number | null;
  readonly height?: number | null;
}

export class PhotoRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async createMediaAsset(input: CreateMediaAssetInput): Promise<MediaAsset> {
    const id = asMediaAssetId(generateId());
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO media_assets (
        id, relative_path, media_type, role, mime_type, byte_size, checksum, width, height, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.relativePath,
        input.mediaType,
        input.role,
        input.mimeType,
        input.byteSize,
        input.checksum ?? null,
        input.width ?? null,
        input.height ?? null,
        now,
      ],
    );

    const created = await this.findMediaAssetById(id);
    if (!created) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back media asset ${id}`);
    }
    return created;
  }

  async isFavorite(id: string): Promise<boolean> {
    const row = await this.db.getFirstAsync<{ is_favorite: number }>(
      'SELECT is_favorite FROM photos WHERE id = ?;',
      [id],
    );
    return row?.is_favorite === 1;
  }

  async setFavorite(id: string, favorite: boolean): Promise<void> {
    await this.db.runAsync('UPDATE photos SET is_favorite = ? WHERE id = ?;', [
      favorite ? 1 : 0,
      id,
    ]);
  }

  /** Newest first, limited so a large library stays responsive. */
  async search(query: string, favoritesOnly: boolean) {
    const like = `%${query}%`;
    return this.db.getAllAsync<{ id: string; date: string; path: string }>(
      `SELECT p.id AS id, p.assigned_local_date AS date, m.relative_path AS path
       FROM photos p
       JOIN media_assets m ON m.id = p.original_asset_id
       JOIN collections c ON c.id = p.collection_id
       WHERE c.archived_at IS NULL
         AND (? = 0 OR p.is_favorite = 1)
         AND (c.name LIKE ? OR p.assigned_local_date LIKE ?
              OR IFNULL(p.tags, '') LIKE ? OR IFNULL(p.note, '') LIKE ? OR IFNULL(p.mood, '') LIKE ?)
       ORDER BY p.assigned_local_date DESC
       LIMIT 300;`,
      [favoritesOnly ? 1 : 0, like, like, like, like, like],
    );
  }

  async getTags(id: string): Promise<string> {
    const row = await this.db.getFirstAsync<{ tags: string | null }>(
      'SELECT tags FROM photos WHERE id = ?;',
      [id],
    );
    return row?.tags ?? '';
  }

  async setTags(id: string, tags: string): Promise<void> {
    await this.db.runAsync('UPDATE photos SET tags = ? WHERE id = ?;', [tags.trim() || null, id]);
  }

  async movePhotos(ids: readonly string[], collectionId: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      for (const id of ids) {
        // A moved photo must not stay as the old collection's cover.
        await this.db.runAsync(
          'UPDATE collections SET cover_photo_id = NULL WHERE cover_photo_id = ?;',
          [id],
        );
        await this.db.runAsync('UPDATE photos SET collection_id = ? WHERE id = ?;', [
          collectionId,
          id,
        ]);
      }
    });
  }

  async getNote(id: string): Promise<{ note: string | null; mood: string | null }> {
    const row = await this.db.getFirstAsync<{ note: string | null; mood: string | null }>(
      'SELECT note, mood FROM photos WHERE id = ?;',
      [id],
    );
    return row ?? { note: null, mood: null };
  }

  async setNote(id: string, note: string | null, mood: string | null): Promise<void> {
    await this.db.runAsync('UPDATE photos SET note = ?, mood = ? WHERE id = ?;', [note, mood, id]);
  }

  async findMediaAssetById(id: MediaAssetId): Promise<MediaAsset | null> {
    const row = await this.db.getFirstAsync<MediaAssetRow>(
      'SELECT * FROM media_assets WHERE id = ?;',
      [id],
    );
    return row ? mapRowToMediaAsset(row) : null;
  }

  async findMediaAssetByChecksum(checksum: string): Promise<MediaAsset | null> {
    const row = await this.db.getFirstAsync<MediaAssetRow>(
      'SELECT * FROM media_assets WHERE checksum = ? LIMIT 1;',
      [checksum],
    );
    return row ? mapRowToMediaAsset(row) : null;
  }

  async listAllMediaAssets(): Promise<MediaAsset[]> {
    const rows = await this.db.getAllAsync<MediaAssetRow>(
      'SELECT * FROM media_assets ORDER BY created_at ASC, id ASC;',
    );
    return rows.map(mapRowToMediaAsset);
  }

  async listAllPhotos(): Promise<Photo[]> {
    const rows = await this.db.getAllAsync<PhotoRow>(
      'SELECT * FROM photos ORDER BY created_at ASC, id ASC;',
    );
    return rows.map(mapRowToPhoto);
  }

  async createPhoto(
    input: CreatePhotoInput,
    collectionTimezoneId: string,
    now: Date = new Date(),
  ): Promise<Photo> {
    assertNotFutureLocalDate(input.assignedLocalDate, collectionTimezoneId, now);

    const id = asPhotoId(generateId());
    const timestamp = now.toISOString();

    await this.db.runAsync(
      `INSERT INTO photos (
        id, collection_id, original_asset_id, assigned_local_date,
        captured_at_utc, capture_timezone_offset_minutes, import_source,
        width, height, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.collectionId,
        input.originalAssetId,
        input.assignedLocalDate,
        input.capturedAtUtc ?? null,
        input.captureTimezoneOffsetMinutes ?? null,
        input.importSource,
        input.width ?? null,
        input.height ?? null,
        timestamp,
        timestamp,
      ],
    );

    const created = await this.findById(id);
    if (!created) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back photo ${id}`);
    }
    return created;
  }

  async findById(id: PhotoId): Promise<Photo | null> {
    const row = await this.db.getFirstAsync<PhotoRow>('SELECT * FROM photos WHERE id = ?;', [id]);
    return row ? mapRowToPhoto(row) : null;
  }

  async listByCollectionAndDate(
    collectionId: CollectionId,
    assignedLocalDate: LocalDate,
  ): Promise<Photo[]> {
    const rows = await this.db.getAllAsync<PhotoRow>(
      'SELECT * FROM photos WHERE collection_id = ? AND assigned_local_date = ?;',
      [collectionId, assignedLocalDate],
    );
    return sortPhotosChronologically(rows.map(mapRowToPhoto));
  }

  async listByCollection(collectionId: CollectionId): Promise<Photo[]> {
    const rows = await this.db.getAllAsync<PhotoRow>(
      'SELECT * FROM photos WHERE collection_id = ?;',
      [collectionId],
    );
    return sortPhotosChronologically(rows.map(mapRowToPhoto));
  }

  async deletePhoto(photoId: PhotoId): Promise<{ deletedAssetRelativePath: string | null }> {
    const photo = await this.findById(photoId);
    if (!photo) {
      throw new PersistenceError('NOT_FOUND', `Photo ${photoId} not found`);
    }

    let deletedAssetRelativePath: string | null = null;

    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        'UPDATE collections SET cover_photo_id = NULL WHERE cover_photo_id = ?;',
        [photoId],
      );
      await this.db.runAsync('DELETE FROM photos WHERE id = ?;', [photoId]);

      const refRow = await this.db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM photos WHERE original_asset_id = ?;',
        [photo.originalAssetId],
      );
      if ((refRow?.count ?? 0) === 0) {
        const asset = await this.findMediaAssetById(photo.originalAssetId);
        if (asset) {
          await this.db.runAsync('DELETE FROM media_assets WHERE id = ?;', [asset.id]);
          deletedAssetRelativePath = asset.relativePath;
        }
      }
    });

    return { deletedAssetRelativePath };
  }
}
