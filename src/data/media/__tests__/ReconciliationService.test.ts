import { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { DatabaseExecutor, RunResult, SqlBindValue } from '@/data/database/types';
import { asMediaAssetId } from '@/domain/value-objects/Id';

import { PhotoStorage, type FileSystemAdapter } from '../PhotoStorage';
import { ReconciliationService } from '../ReconciliationService';

jest.mock('expo-file-system', () => ({
  Directory: jest.fn(),
  File: jest.fn(),
  Paths: { document: { uri: 'file:///app-docs' } },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => '00000000-0000-4000-8000-000000000001',
  digest: jest.fn(),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

class MockReconcileFs implements FileSystemAdapter {
  readonly files = new Map<string, number>();
  throwOnExistsFor = new Set<string>();

  async ensureDirectory(): Promise<void> {}
  async exists(filePath: string): Promise<boolean> {
    if (this.throwOnExistsFor.has(filePath)) {
      throw new Error('EACCES: temporary permission error');
    }
    return this.files.has(filePath);
  }
  async getSize(filePath: string): Promise<number> {
    return this.files.get(filePath) ?? 0;
  }
  async copyFile(): Promise<void> {}
  async moveFile(): Promise<void> {}
  async deleteFile(filePath: string): Promise<void> {
    this.files.delete(filePath);
  }
  async listFiles(dirPath: string): Promise<string[]> {
    const prefix = dirPath.endsWith('/') ? dirPath : `${dirPath}/`;
    const names: string[] = [];
    for (const key of this.files.keys()) {
      if (key.startsWith(prefix)) {
        names.push(key.slice(prefix.length));
      }
    }
    return names;
  }
  async computeSha256(filePath: string): Promise<string> {
    return `sha256:${filePath}`;
  }
}

class MockReconcileDb implements DatabaseExecutor {
  mediaAssets: Record<string, unknown>[] = [];
  photos: Record<string, unknown>[] = [];

  async execAsync(): Promise<void> {}
  async runAsync(): Promise<RunResult> {
    return { changes: 0, lastInsertRowId: 0 };
  }
  async getFirstAsync<T>(): Promise<T | null> {
    return null;
  }
  async getAllAsync<T>(source: string): Promise<T[]> {
    if (source.includes('FROM media_assets')) {
      return this.mediaAssets as unknown as T[];
    }
    if (source.includes('FROM photos')) {
      return this.photos as unknown as T[];
    }
    return [];
  }
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
  async query(_: string, __?: readonly SqlBindValue[]): Promise<void> {}
}

describe('ReconciliationService (DF-016)', () => {
  it('cleans .tmp files, detects orphaned and missing files without deleting originals or DB rows', async () => {
    const fs = new MockReconcileFs();
    const db = new MockReconcileDb();
    const photoRepo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new ReconciliationService(photoRepo, storage);

    fs.files.set('file:///app-docs/media/originals/interrupted.jpg.tmp', 512);
    fs.files.set('file:///app-docs/media/originals/orphan.jpg', 2048);

    db.mediaAssets.push({
      id: asMediaAssetId('missing-asset'),
      relative_path: 'media/originals/missing.jpg',
      media_type: 'image',
      role: 'original',
      mime_type: 'image/jpeg',
      byte_size: 1024,
      checksum: 'abc',
      width: 100,
      height: 100,
      created_at: '2026-06-15T00:00:00.000Z',
    });

    const report1 = await service.reconcile();
    expect(report1.cleanedTempFiles).toEqual(['interrupted.jpg.tmp']);
    expect(report1.orphanedFiles).toEqual(['media/originals/orphan.jpg']);
    expect(report1.missingFiles).toHaveLength(1);
    expect(report1.isClean).toBe(false);

    // Original orphan file and DB record must be preserved
    expect(fs.files.has('file:///app-docs/media/originals/orphan.jpg')).toBe(true);
    expect(db.mediaAssets).toHaveLength(1);

    // Repeated reconciliation is idempotent
    const report2 = await service.reconcile();
    expect(report2.cleanedTempFiles).toEqual([]);
    expect(report2.orphanedFiles).toEqual(['media/originals/orphan.jpg']);
    expect(report2.missingFiles).toHaveLength(1);
  });

  it('captures recoverable filesystem errors without crashing or deleting DB records', async () => {
    const fs = new MockReconcileFs();
    const db = new MockReconcileDb();
    const photoRepo = new PhotoRepository(db);
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const service = new ReconciliationService(photoRepo, storage);

    db.mediaAssets.push({
      id: asMediaAssetId('locked-asset'),
      relative_path: 'media/originals/locked.jpg',
      media_type: 'image',
      role: 'original',
      mime_type: 'image/jpeg',
      byte_size: 1024,
      checksum: 'abc',
      width: 100,
      height: 100,
      created_at: '2026-06-15T00:00:00.000Z',
    });
    fs.throwOnExistsFor.add('file:///app-docs/media/originals/locked.jpg');

    const report = await service.reconcile();
    expect(report.fsErrors).toHaveLength(1);
    expect(report.isClean).toBe(false);
    expect(db.mediaAssets).toHaveLength(1);
  });
});
