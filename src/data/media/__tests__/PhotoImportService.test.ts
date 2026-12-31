import { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { DatabaseExecutor, RunResult, SqlBindValue } from '@/data/database/types';
import { asCollectionId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { PhotoImportService } from '../PhotoImportService';
import { PhotoStorage, type FileSystemAdapter } from '../PhotoStorage';

jest.mock('expo-file-system', () => ({
  Directory: jest.fn(),
  File: jest.fn(),
  Paths: { document: { uri: 'file:///app-docs' } },
}));

let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `00000000-0000-4000-8000-${String(++mockUuidCounter).padStart(12, '0')}`,
  digest: jest.fn(),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

class MockImportFs implements FileSystemAdapter {
  readonly files = new Map<string, number>();
  readonly contentHashes = new Map<string, string>();
  copyCount = 0;

  async ensureDirectory(): Promise<void> {}
  async exists(filePath: string): Promise<boolean> {
    return this.files.has(filePath);
  }
  async getSize(filePath: string): Promise<number> {
    return this.files.get(filePath) ?? 0;
  }
  async copyFile(fromUri: string, toPath: string): Promise<void> {
    this.copyCount += 1;
    this.files.set(toPath, this.files.get(fromUri) ?? 2048);
  }
  async moveFile(fromPath: string, toPath: string): Promise<void> {
    const size = this.files.get(fromPath) ?? 2048;
    this.files.delete(fromPath);
    this.files.set(toPath, size);
  }
  async deleteFile(filePath: string): Promise<void> {
    this.files.delete(filePath);
  }
  async listFiles(): Promise<string[]> {
    return [];
  }
  async computeSha256(filePath: string): Promise<string> {
    return this.contentHashes.get(filePath) ?? `hash:${filePath}`;
  }
}

class MockImportDb implements DatabaseExecutor {
  readonly mediaAssets: Record<string, unknown>[] = [];
  readonly photos: Record<string, unknown>[] = [];
  failNextPhotoInsert = false;

  async execAsync(): Promise<void> {}
  async runAsync(source: string, params: readonly SqlBindValue[] = []): Promise<RunResult> {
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
      if (this.failNextPhotoInsert) {
        this.failNextPhotoInsert = false;
        throw new Error('Simulated DB constraint failure');
      }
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
    if (source.includes('FROM media_assets WHERE id = ?')) {
      return (this.mediaAssets.find((m) => m.id === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('FROM media_assets WHERE checksum = ?')) {
      return (this.mediaAssets.find((m) => m.checksum === params[0]) as T | undefined) ?? null;
    }
    if (source.includes('FROM photos WHERE id = ?')) {
      return (this.photos.find((p) => p.id === params[0]) as T | undefined) ?? null;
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

describe('PhotoImportService (DF-018)', () => {
  const fixedNow = new Date('2026-06-15T12:00:00.000Z');
  const colA = asCollectionId('col-a');
  const colB = asCollectionId('col-b');

  it('deduplicates identical content with different filenames across collections', async () => {
    const fs = new MockImportFs();
    const db = new MockImportDb();
    const repo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new PhotoImportService(db, repo, storage);

    fs.contentHashes.set('file:///picker/IMG_001.jpg', 'same-sha256');
    fs.contentHashes.set('file:///picker/renamed_copy.jpg', 'same-sha256');

    const first = await service.importPhoto(
      {
        sourceUri: 'file:///picker/IMG_001.jpg',
        extension: 'jpg',
        mimeType: 'image/jpeg',
        collectionId: colA,
        collectionTimezoneId: 'UTC',
        assignedLocalDate: parseLocalDate('2026-06-15'),
        importSource: 'gallery',
      },
      fixedNow,
    );

    const second = await service.importPhoto(
      {
        sourceUri: 'file:///picker/renamed_copy.jpg',
        extension: 'jpg',
        mimeType: 'image/jpeg',
        collectionId: colB,
        collectionTimezoneId: 'UTC',
        assignedLocalDate: parseLocalDate('2026-06-14'),
        importSource: 'gallery',
      },
      fixedNow,
    );

    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.mediaAsset.id).toBe(first.mediaAsset.id);
    expect(second.photo.collectionId).toBe(colB);
    expect(second.photo.assignedLocalDate).toBe('2026-06-14');
    expect(fs.copyCount).toBe(1);
    expect(db.mediaAssets).toHaveLength(1);
    expect(db.photos).toHaveLength(2);
  });

  it('stores different content with the same filename as separate assets', async () => {
    const fs = new MockImportFs();
    const db = new MockImportDb();
    const repo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new PhotoImportService(db, repo, storage);

    fs.contentHashes.set('file:///picker/photo.jpg', 'hash-1');
    const r1 = await service.importPhoto(
      {
        sourceUri: 'file:///picker/photo.jpg',
        extension: 'jpg',
        mimeType: 'image/jpeg',
        collectionId: colA,
        collectionTimezoneId: 'UTC',
        assignedLocalDate: parseLocalDate('2026-06-15'),
        importSource: 'camera',
      },
      fixedNow,
    );

    fs.contentHashes.set('file:///picker/photo.jpg', 'hash-2');
    const r2 = await service.importPhoto(
      {
        sourceUri: 'file:///picker/photo.jpg',
        extension: 'jpg',
        mimeType: 'image/jpeg',
        collectionId: colA,
        collectionTimezoneId: 'UTC',
        assignedLocalDate: parseLocalDate('2026-06-15'),
        importSource: 'camera',
      },
      fixedNow,
    );

    expect(r2.deduplicated).toBe(false);
    expect(r2.mediaAsset.id).not.toBe(r1.mediaAsset.id);
    expect(fs.copyCount).toBe(2);
  });

  it('serializes concurrent imports of the same file so only one physical copy is made', async () => {
    const fs = new MockImportFs();
    const db = new MockImportDb();
    const repo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new PhotoImportService(db, repo, storage);

    fs.contentHashes.set('file:///picker/concurrent.jpg', 'concurrent-hash');

    const [r1, r2] = await Promise.all([
      service.importPhoto(
        {
          sourceUri: 'file:///picker/concurrent.jpg',
          extension: 'jpg',
          mimeType: 'image/jpeg',
          collectionId: colA,
          collectionTimezoneId: 'UTC',
          assignedLocalDate: parseLocalDate('2026-06-15'),
          importSource: 'gallery',
        },
        fixedNow,
      ),
      service.importPhoto(
        {
          sourceUri: 'file:///picker/concurrent.jpg',
          extension: 'jpg',
          mimeType: 'image/jpeg',
          collectionId: colB,
          collectionTimezoneId: 'UTC',
          assignedLocalDate: parseLocalDate('2026-06-15'),
          importSource: 'gallery',
        },
        fixedNow,
      ),
    ]);

    expect(r1.mediaAsset.id).toBe(r2.mediaAsset.id);
    expect(fs.copyCount).toBe(1);
  });

  it('cleans up physical file when DB insert fails', async () => {
    const fs = new MockImportFs();
    const db = new MockImportDb();
    db.failNextPhotoInsert = true;
    const repo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new PhotoImportService(db, repo, storage);

    await expect(
      service.importPhoto(
        {
          sourceUri: 'file:///picker/fail.jpg',
          extension: 'jpg',
          mimeType: 'image/jpeg',
          collectionId: colA,
          collectionTimezoneId: 'UTC',
          assignedLocalDate: parseLocalDate('2026-06-15'),
          importSource: 'gallery',
        },
        fixedNow,
      ),
    ).rejects.toThrow('Simulated DB constraint failure');

    expect(fs.files.size).toBe(0);
  });
});
