import { PersistenceError } from '@/domain/errors/PersistenceError';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { runMigrations } from '../migrations';
import { CollectionRepository } from '../repositories/CollectionRepository';
import { PhotoRepository } from '../repositories/PhotoRepository';
import type { DatabaseExecutor, RunResult, SqlBindValue } from '../types';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`,
  };
});

class InMemoryDatabaseExecutor implements DatabaseExecutor {
  readonly executedSql: string[] = [];
  readonly appliedMigrations: { version: number; name: string; applied_at: string }[] = [];
  readonly collections: Record<string, unknown>[] = [];
  readonly mediaAssets: Record<string, unknown>[] = [];
  readonly photos: Record<string, unknown>[] = [];

  async execAsync(source: string): Promise<void> {
    this.executedSql.push(source);
  }

  async runAsync(source: string, params: readonly SqlBindValue[] = []): Promise<RunResult> {
    if (source.startsWith('INSERT INTO schema_migrations')) {
      this.appliedMigrations.push({
        version: Number(params[0]),
        name: String(params[1]),
        applied_at: String(params[2]),
      });
      return { changes: 1, lastInsertRowId: this.appliedMigrations.length };
    }
    if (source.startsWith('INSERT INTO collections')) {
      this.collections.push({
        id: params[0],
        name: params[1],
        description: params[2],
        collection_type: params[3],
        start_date: params[4],
        end_date: params[5],
        timezone_id: params[6],
        cover_photo_id: null,
        reminder_enabled: params[7],
        reminder_local_time: params[8],
        created_at: params[9],
        updated_at: params[10],
        archived_at: null,
      });
      return { changes: 1, lastInsertRowId: this.collections.length };
    }
    if (source.startsWith('INSERT INTO media_assets')) {
      this.mediaAssets.push({
        id: params[0],
        relative_path: params[1],
        media_type: params[2],
        role: params[3],
        mime_type: params[4],
        byte_size: params[5],
        checksum: params[6],
        width: params[7],
        height: params[8],
        created_at: params[9],
      });
      return { changes: 1, lastInsertRowId: this.mediaAssets.length };
    }
    if (source.startsWith('INSERT INTO photos')) {
      this.photos.push({
        id: params[0],
        collection_id: params[1],
        original_asset_id: params[2],
        assigned_local_date: params[3],
        captured_at_utc: params[4],
        capture_timezone_offset_minutes: params[5],
        import_source: params[6],
        width: params[7],
        height: params[8],
        created_at: params[9],
        updated_at: params[10],
      });
      return { changes: 1, lastInsertRowId: this.photos.length };
    }
    return { changes: 0, lastInsertRowId: 0 };
  }

  async getFirstAsync<T>(source: string, params: readonly SqlBindValue[] = []): Promise<T | null> {
    if (source.includes('FROM collections WHERE id = ?')) {
      return (this.collections.find((c) => c.id === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('FROM media_assets WHERE id = ?')) {
      return (this.mediaAssets.find((m) => m.id === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('FROM photos WHERE id = ?')) {
      return (this.photos.find((p) => p.id === params[0]) as T | undefined) ?? null;
    }
    return null;
  }

  async getAllAsync<T>(source: string, params: readonly SqlBindValue[] = []): Promise<T[]> {
    if (source.includes('FROM schema_migrations')) {
      return this.appliedMigrations as unknown as T[];
    }
    if (source.includes('FROM collections WHERE archived_at IS NULL')) {
      return this.collections.filter((c) => c.archived_at === null) as unknown as T[];
    }
    if (source.includes('FROM photos WHERE collection_id = ? AND assigned_local_date = ?')) {
      return this.photos.filter(
        (p) => p.collection_id === params[0] && p.assigned_local_date === params[1],
      ) as unknown as T[];
    }
    return [];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

describe('Persistence layer', () => {
  it('enables foreign keys and runs migrations idempotently', async () => {
    const db = new InMemoryDatabaseExecutor();
    const firstRun = await runMigrations(db);
    expect(firstRun).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(db.executedSql[0]).toBe('PRAGMA foreign_keys = ON;');

    const secondRun = await runMigrations(db);
    expect(secondRun).toEqual([]);
  });

  it('creates and retrieves collections', async () => {
    const db = new InMemoryDatabaseExecutor();
    const repo = new CollectionRepository(db);

    const created = await repo.create({
      name: '2026 Journal',
      collectionType: 'yearly',
      timezoneId: 'UTC',
    });

    expect(created.name).toBe('2026 Journal');
    expect(created.collectionType).toBe('yearly');
    expect(await repo.findById(created.id)).toEqual(created);
    expect(await repo.listActive()).toHaveLength(1);
  });

  it('stores multiple photos on the same day, preserves capture time, and rejects future dates', async () => {
    const db = new InMemoryDatabaseExecutor();
    const collectionRepo = new CollectionRepository(db);
    const photoRepo = new PhotoRepository(db);
    const fixedNow = new Date('2026-06-15T12:00:00.000Z');

    const collection = await collectionRepo.create({
      name: 'Daily',
      collectionType: 'custom',
      timezoneId: 'UTC',
    });

    const asset1 = await photoRepo.createMediaAsset({
      relativePath: 'media/originals/a1.jpg',
      mediaType: 'image',
      role: 'original',
      mimeType: 'image/jpeg',
      byteSize: 1024,
    });
    const asset2 = await photoRepo.createMediaAsset({
      relativePath: 'media/originals/a2.jpg',
      mediaType: 'image',
      role: 'original',
      mimeType: 'image/jpeg',
      byteSize: 2048,
    });

    await photoRepo.createPhoto(
      {
        collectionId: collection.id,
        originalAssetId: asset1.id,
        assignedLocalDate: parseLocalDate('2026-06-15'),
        capturedAtUtc: '2026-06-15T10:00:00.000Z',
        importSource: 'gallery',
      },
      collection.timezoneId,
      fixedNow,
    );

    await photoRepo.createPhoto(
      {
        collectionId: collection.id,
        originalAssetId: asset2.id,
        assignedLocalDate: parseLocalDate('2026-06-15'),
        capturedAtUtc: '2026-06-15T08:00:00.000Z',
        importSource: 'camera',
      },
      collection.timezoneId,
      fixedNow,
    );

    const dayPhotos = await photoRepo.listByCollectionAndDate(
      collection.id,
      parseLocalDate('2026-06-15'),
    );
    expect(dayPhotos).toHaveLength(2);
    expect(dayPhotos[0]?.capturedAtUtc).toBe('2026-06-15T08:00:00.000Z');
    expect(dayPhotos[1]?.capturedAtUtc).toBe('2026-06-15T10:00:00.000Z');

    await expect(
      photoRepo.createPhoto(
        {
          collectionId: collection.id,
          originalAssetId: asset1.id,
          assignedLocalDate: parseLocalDate('2026-06-16'),
          importSource: 'gallery',
        },
        collection.timezoneId,
        fixedNow,
      ),
    ).rejects.toThrow(PersistenceError);
  });
});
