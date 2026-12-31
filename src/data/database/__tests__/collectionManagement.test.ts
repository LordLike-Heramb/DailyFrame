import { asPhotoId } from '@/domain/value-objects/Id';

import { CollectionRepository } from '../repositories/CollectionRepository';
import { PhotoRepository } from '../repositories/PhotoRepository';
import type { DatabaseExecutor, RunResult, SqlBindValue } from '../types';

let mockUuid = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `00000000-0000-4000-8000-${String(++mockUuid).padStart(12, '0')}`,
}));

class MockPhase2Db implements DatabaseExecutor {
  collections: Record<string, unknown>[] = [];
  mediaAssets: Record<string, unknown>[] = [];
  photos: Record<string, unknown>[] = [];

  async execAsync(): Promise<void> {}
  async runAsync(source: string, params: readonly SqlBindValue[] = []): Promise<RunResult> {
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
      return { changes: 1, lastInsertRowId: 1 };
    }
    if (source.startsWith('UPDATE collections SET name = ?')) {
      const col = this.collections.find((c) => c.id === params[3]);
      if (col) {
        col.name = params[0];
        col.description = params[1];
        col.updated_at = params[2];
      }
      return { changes: 1, lastInsertRowId: 0 };
    }
    if (source.startsWith('UPDATE collections SET cover_photo_id = ?')) {
      const col = this.collections.find((c) => c.id === params[2]);
      if (col) col.cover_photo_id = params[0];
      return { changes: 1, lastInsertRowId: 0 };
    }
    if (source.startsWith('UPDATE collections SET cover_photo_id = NULL')) {
      for (const col of this.collections) {
        if (col.cover_photo_id === params[0]) col.cover_photo_id = null;
      }
      return { changes: 1, lastInsertRowId: 0 };
    }
    if (source.startsWith('DELETE FROM collections')) {
      this.collections = this.collections.filter((c) => c.id !== params[0]);
      return { changes: 1, lastInsertRowId: 0 };
    }
    if (source.startsWith('DELETE FROM photos')) {
      this.photos = this.photos.filter((p) => p.id !== params[0]);
      return { changes: 1, lastInsertRowId: 0 };
    }
    if (source.startsWith('DELETE FROM media_assets')) {
      this.mediaAssets = this.mediaAssets.filter((m) => m.id !== params[0]);
      return { changes: 1, lastInsertRowId: 0 };
    }
    return { changes: 0, lastInsertRowId: 0 };
  }

  async getFirstAsync<T>(source: string, params: readonly SqlBindValue[] = []): Promise<T | null> {
    if (source.includes('FROM collections WHERE id = ?')) {
      return (this.collections.find((c) => c.id === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('FROM photos WHERE id = ?')) {
      return (this.photos.find((p) => p.id === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('SELECT COUNT(*) AS count FROM photos')) {
      const count = this.photos.filter((p) => p.original_asset_id === params[0]).length;
      return { count } as unknown as T;
    }
    if (source.includes('FROM media_assets WHERE id = ?')) {
      return (this.mediaAssets.find((m) => m.id === params[0]) as T | undefined) ?? null;
    }
    return null;
  }

  async getAllAsync<T>(): Promise<T[]> {
    return [];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

describe('Phase 2 Collection & Photo Management', () => {
  it('supports creating, renaming, editing description, setting cover, and deleting collections', async () => {
    const db = new MockPhase2Db();
    const repo = new CollectionRepository(db);

    const created = await repo.create({
      name: 'Summer',
      description: 'Trip',
      collectionType: 'album',
      timezoneId: 'UTC',
    });
    expect(created.description).toBe('Trip');

    const updated = await repo.update(created.id, {
      name: 'Summer 2026',
      description: 'Updated',
    });
    expect(updated.name).toBe('Summer 2026');
    expect(updated.description).toBe('Updated');

    const withCover = await repo.setCoverPhoto(created.id, asPhotoId('photo-1'));
    expect(withCover.coverPhotoId).toBe('photo-1');

    await repo.deleteById(created.id);
    expect(await repo.findById(created.id)).toBeNull();
  });

  it('clears cover_photo_id and deletes unreferenced media_asset on photo removal', async () => {
    const db = new MockPhase2Db();
    const colRepo = new CollectionRepository(db);
    const photoRepo = new PhotoRepository(db);

    const col = await colRepo.create({
      name: 'Album',
      collectionType: 'album',
      timezoneId: 'UTC',
    });
    db.mediaAssets.push({
      id: 'asset-1',
      relative_path: 'media/originals/asset-1.jpg',
      media_type: 'image',
      role: 'original',
      mime_type: 'image/jpeg',
      byte_size: 1000,
      checksum: 'c1',
      width: 100,
      height: 100,
      created_at: '2026-06-15T00:00:00.000Z',
    });
    db.photos.push({
      id: 'photo-1',
      collection_id: col.id,
      original_asset_id: 'asset-1',
      assigned_local_date: '2026-06-15',
      captured_at_utc: null,
      capture_timezone_offset_minutes: null,
      import_source: 'gallery',
      width: 100,
      height: 100,
      created_at: '2026-06-15T00:00:00.000Z',
      updated_at: '2026-06-15T00:00:00.000Z',
    });
    await colRepo.setCoverPhoto(col.id, asPhotoId('photo-1'));

    const result = await photoRepo.deletePhoto(asPhotoId('photo-1'));
    expect(result.deletedAssetRelativePath).toBe('media/originals/asset-1.jpg');
    expect((await colRepo.findById(col.id))?.coverPhotoId).toBeNull();
  });
});
