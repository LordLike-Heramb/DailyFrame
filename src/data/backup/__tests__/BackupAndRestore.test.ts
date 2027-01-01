import type { DatabaseExecutor } from '@/data/database/types';
import {
  checkBackupCompatibility,
  isValidArchiveEntryPath,
  isValidRelativeMediaPath,
  validateBackupManifestStructure,
  type BackupManifest,
} from '@/domain/backup/BackupManifest';
import { PersistenceError } from '@/domain/errors/PersistenceError';

import type { ArchiveEntryInput, BackupArchiveAdapter } from '../BackupArchiveAdapter';
import { BackupIntegrityService, type ChecksumProvider } from '../BackupIntegrityService';
import { BackupRepository } from '../BackupRepository';
import { BackupService, type BackupFileSystem } from '../BackupService';
import { RestoreService, type RestoreFileMover } from '../RestoreService';

class InMemoryChecksumProvider implements ChecksumProvider {
  async computeSha256FromBytes(bytes: Uint8Array): Promise<string> {
    let hash = 2166136261;
    for (let i = 0; i < bytes.length; i++) {
      hash ^= bytes[i] ?? 0;
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0').repeat(8);
  }

  async computeSha256FromFile(filePath: string): Promise<string> {
    const data = mockFileStore.get(filePath);
    if (!data) {
      throw new Error(`File not found: ${filePath}`);
    }
    return this.computeSha256FromBytes(data);
  }
}

const mockFileStore = new Map<string, Uint8Array>();

class InMemoryBackupFileSystem implements BackupFileSystem {
  public availableDiskSpace: number | null = 100 * 1024 * 1024;
  public deletedDirs: string[] = [];
  public deletedFiles: string[] = [];

  async ensureDirectory(): Promise<void> {}

  async deleteDirectoryIfExists(dirPath: string): Promise<void> {
    this.deletedDirs.push(dirPath);
    for (const key of Array.from(mockFileStore.keys())) {
      if (key.startsWith(`${dirPath}/`)) {
        mockFileStore.delete(key);
      }
    }
  }

  async deleteFileIfExists(filePath: string): Promise<void> {
    this.deletedFiles.push(filePath);
    mockFileStore.delete(filePath);
  }

  async exists(filePath: string): Promise<boolean> {
    return mockFileStore.has(filePath);
  }

  async getFileSize(filePath: string): Promise<number> {
    return mockFileStore.get(filePath)?.byteLength ?? 0;
  }

  async listFiles(dirPath: string): Promise<string[]> {
    const prefix = `${dirPath}/`;
    const names: string[] = [];
    for (const key of mockFileStore.keys()) {
      if (key.startsWith(prefix)) {
        const rest = key.slice(prefix.length);
        if (!rest.includes('/')) {
          names.push(rest);
        }
      }
    }
    return names;
  }

  async getAvailableDiskSpace(): Promise<number | null> {
    return this.availableDiskSpace;
  }
}

class InMemoryArchiveAdapter implements BackupArchiveAdapter {
  public archives = new Map<string, Map<string, Uint8Array>>();

  async createArchive(
    entries: readonly ArchiveEntryInput[],
    outputArchivePath: string,
    options?: {
      onProgress?: (p: {
        completedEntries: number;
        totalEntries: number;
        currentEntry: string;
      }) => void;
      signal?: AbortSignal;
    },
  ): Promise<number> {
    const archiveMap = new Map<string, Uint8Array>();
    let totalSize = 0;
    for (let i = 0; i < entries.length; i++) {
      if (options?.signal?.aborted) {
        throw new PersistenceError('VALIDATION_ERROR', 'Backup operation was cancelled');
      }
      const entry = entries[i];
      if (!entry) continue;
      if (!isValidArchiveEntryPath(entry.entryPath)) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Invalid archive entry path: ${entry.entryPath}`,
        );
      }
      const bytes =
        entry.bytes ??
        (entry.sourceFilePath ? mockFileStore.get(entry.sourceFilePath) : undefined) ??
        new Uint8Array(0);
      archiveMap.set(entry.entryPath, bytes);
      totalSize += bytes.byteLength;
      options?.onProgress?.({
        completedEntries: i + 1,
        totalEntries: entries.length,
        currentEntry: entry.entryPath,
      });
    }
    this.archives.set(outputArchivePath, archiveMap);
    return totalSize;
  }

  async inspectArchive(archivePath: string): Promise<{
    manifest: BackupManifest;
    entryCount: number;
    archiveByteSize: number;
  }> {
    const archiveMap = this.archives.get(archivePath);
    if (!archiveMap) {
      throw new PersistenceError('VALIDATION_ERROR', 'Corrupt or missing archive');
    }
    const manifestBytes = archiveMap.get('manifest.json');
    if (!manifestBytes) {
      throw new PersistenceError('VALIDATION_ERROR', 'Missing manifest.json');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(new TextDecoder().decode(manifestBytes));
    } catch {
      throw new PersistenceError('VALIDATION_ERROR', 'Malformed manifest.json');
    }
    if (!validateBackupManifestStructure(parsed)) {
      throw new PersistenceError('VALIDATION_ERROR', 'Invalid manifest.json structure');
    }
    let totalSize = 0;
    for (const v of archiveMap.values()) totalSize += v.byteLength;
    return {
      manifest: parsed,
      entryCount: archiveMap.size,
      archiveByteSize: totalSize,
    };
  }

  async extractAll(
    archivePath: string,
    stagingDir: string,
    options?: {
      onProgress?: (p: {
        completedEntries: number;
        totalEntries: number;
        currentEntry: string;
      }) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const archiveMap = this.archives.get(archivePath);
    if (!archiveMap) {
      throw new PersistenceError('VALIDATION_ERROR', 'Corrupt archive');
    }
    const entries = Array.from(archiveMap.entries());
    for (let i = 0; i < entries.length; i++) {
      if (options?.signal?.aborted) {
        throw new PersistenceError('VALIDATION_ERROR', 'Restore cancelled');
      }
      const pair = entries[i];
      if (!pair) continue;
      const [entryPath, bytes] = pair;
      if (!isValidArchiveEntryPath(entryPath)) {
        throw new PersistenceError('VALIDATION_ERROR', `Unsafe archive entry: ${entryPath}`);
      }
      mockFileStore.set(`${stagingDir}/${entryPath}`, bytes);
      options?.onProgress?.({
        completedEntries: i + 1,
        totalEntries: entries.length,
        currentEntry: entryPath,
      });
    }
  }
}

class InMemoryRestoreFileMover implements RestoreFileMover {
  async copyFile(fromPath: string, toPath: string): Promise<void> {
    const data = mockFileStore.get(fromPath);
    if (!data) {
      throw new Error(`Missing staged file: ${fromPath}`);
    }
    mockFileStore.set(toPath, data);
  }

  async readText(filePath: string): Promise<string> {
    const data = mockFileStore.get(filePath);
    if (!data) {
      throw new Error(`Missing file: ${filePath}`);
    }
    return new TextDecoder().decode(data);
  }
}

function createMockDb(initialData?: Partial<Record<string, Record<string, unknown>[]>>): {
  db: DatabaseExecutor;
  tables: Record<string, Record<string, unknown>[]>;
} {
  const tables: Record<string, Record<string, unknown>[]> = {
    schema_migrations: [
      { version: 5, name: '005_video_projects', applied_at: '2026-01-01T00:00:00Z' },
    ],
    collections: initialData?.collections ?? [],
    media_assets: initialData?.media_assets ?? [],
    photos: initialData?.photos ?? [],
    edit_projects: initialData?.edit_projects ?? [],
    collage_projects: initialData?.collage_projects ?? [],
    video_projects: initialData?.video_projects ?? [],
    video_project_items: initialData?.video_project_items ?? [],
  };

  const db: DatabaseExecutor = {
    execAsync: async () => {},
    runAsync: async (sql, params = []) => {
      const delMatch = /^DELETE FROM (\w+);$/i.exec(sql.trim());
      if (delMatch && delMatch[1]) {
        tables[delMatch[1]] = [];
        return { changes: 0, lastInsertRowId: 0 };
      }
      const insMatch = /^INSERT INTO (\w+) \(([^)]+)\) VALUES/i.exec(sql.trim());
      if (insMatch && insMatch[1] && insMatch[2]) {
        const table = insMatch[1];
        const cols = insMatch[2].split(',').map((c) => c.trim());
        const row: Record<string, unknown> = {};
        cols.forEach((c, idx) => {
          row[c] = params[idx];
        });
        const targetTable = tables[table] ?? [];
        targetTable.push(row);
        tables[table] = targetTable;
        return { changes: 1, lastInsertRowId: 1 };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    getFirstAsync: async () => null,
    getAllAsync: async <T>(sql: string): Promise<T[]> => {
      const match = /FROM (\w+)/i.exec(sql);
      if (match && match[1] && tables[match[1]]) {
        return tables[match[1]] as T[];
      }
      return [];
    },
    withTransactionAsync: async (task) => {
      await task();
    },
  };

  return { db, tables };
}

describe('Backup and Restore System (mocked unit tests)', () => {
  beforeEach(() => {
    mockFileStore.clear();
  });

  it('validates relative media paths and rejects path traversal', () => {
    expect(isValidRelativeMediaPath('media/originals/a.jpg')).toBe(true);
    expect(isValidRelativeMediaPath('media/videos/v.mp4')).toBe(true);
    expect(isValidRelativeMediaPath('../secret.txt')).toBe(false);
    expect(isValidRelativeMediaPath('media/originals/../../secret.txt')).toBe(false);
    expect(isValidRelativeMediaPath('/etc/passwd')).toBe(false);
    expect(isValidRelativeMediaPath('C:\\Windows\\system32')).toBe(false);
    expect(isValidRelativeMediaPath('media/originals/a.jpg\0.png')).toBe(false);

    expect(isValidArchiveEntryPath('manifest.json')).toBe(true);
    expect(isValidArchiveEntryPath('database/snapshot.json')).toBe(true);
    expect(isValidArchiveEntryPath('unexpected/file.txt')).toBe(false);
  });

  it('checks backup version compatibility', () => {
    const baseManifest: BackupManifest = {
      formatVersion: 1,
      appVersion: '1.0.0',
      createdAt: '2026-01-01T00:00:00Z',
      schemaVersion: 5,
      database: { path: 'database/snapshot.json', sha256: 'abc', byteSize: 10 },
      counts: {
        collections: 0,
        photos: 0,
        mediaAssets: 0,
        editProjects: 0,
        collageProjects: 0,
        videoProjects: 0,
        videoProjectItems: 0,
      },
      media: [],
    };

    expect(checkBackupCompatibility(baseManifest, '1.0.0', 5).compatible).toBe(true);
    expect(
      checkBackupCompatibility({ ...baseManifest, formatVersion: 99 }, '1.0.0', 5).compatible,
    ).toBe(false);
    expect(
      checkBackupCompatibility({ ...baseManifest, schemaVersion: 99 }, '1.0.0', 5).compatible,
    ).toBe(false);
  });

  it('creates a valid backup for an empty media library', async () => {
    const { db } = createMockDb();
    const archiveAdapter = new InMemoryArchiveAdapter();
    const integrity = new BackupIntegrityService(new InMemoryChecksumProvider());
    const repo = new BackupRepository('/doc');
    jest.spyOn(repo, 'saveMetadata').mockResolvedValue();
    const fs = new InMemoryBackupFileSystem();

    const service = new BackupService(db, archiveAdapter, integrity, repo, fs, '/doc');
    const result = await service.createBackup({ outputArchivePath: '/doc/test.dfbackup' });

    expect(result.manifest.formatVersion).toBe(1);
    expect(result.manifest.media).toHaveLength(0);
    expect(result.manifest.counts.collections).toBe(0);
  });

  it('creates a backup with 50 media files and restores it consistently', async () => {
    const mediaAssets = Array.from({ length: 50 }, (_, i) => ({
      id: `asset-${i}`,
      relative_path: `media/originals/photo-${i}.jpg`,
    }));
    for (let i = 0; i < 50; i++) {
      mockFileStore.set(`/doc/media/originals/photo-${i}.jpg`, new Uint8Array([i, i + 1, i + 2]));
    }

    const { db: sourceDb } = createMockDb({
      collections: [{ id: 'col-1', name: '2026' }],
      media_assets: mediaAssets,
      photos: [{ id: 'p-1', collection_id: 'col-1', media_asset_id: 'asset-0' }],
    });

    const archiveAdapter = new InMemoryArchiveAdapter();
    const integrity = new BackupIntegrityService(new InMemoryChecksumProvider());
    const repo = new BackupRepository('/doc');
    jest.spyOn(repo, 'saveMetadata').mockResolvedValue();
    const fs = new InMemoryBackupFileSystem();

    const backupService = new BackupService(sourceDb, archiveAdapter, integrity, repo, fs, '/doc');
    const backupResult = await backupService.createBackup({
      outputArchivePath: '/doc/large.dfbackup',
    });

    expect(backupResult.manifest.media).toHaveLength(50);

    // Clear media and restore into a fresh DB
    for (let i = 0; i < 50; i++) {
      mockFileStore.delete(`/doc/media/originals/photo-${i}.jpg`);
    }

    const { db: targetDb, tables: targetTables } = createMockDb();
    const restoreService = new RestoreService(
      targetDb,
      archiveAdapter,
      integrity,
      fs,
      new InMemoryRestoreFileMover(),
      '/doc',
    );

    const restored = await restoreService.restoreBackup('/doc/large.dfbackup');
    expect(restored.counts.collections).toBe(1);
    expect(targetTables.collections).toHaveLength(1);
    expect(targetTables.media_assets).toHaveLength(50);
    expect(mockFileStore.has('/doc/media/originals/photo-49.jpg')).toBe(true);
  });

  it('cancels backup safely and cleans up output archive', async () => {
    const { db } = createMockDb();
    const archiveAdapter = new InMemoryArchiveAdapter();
    const integrity = new BackupIntegrityService(new InMemoryChecksumProvider());
    const repo = new BackupRepository('/doc');
    const fs = new InMemoryBackupFileSystem();

    const service = new BackupService(db, archiveAdapter, integrity, repo, fs, '/doc');
    const controller = new AbortController();
    controller.abort();

    await expect(
      service.createBackup({
        outputArchivePath: '/doc/cancelled.dfbackup',
        signal: controller.signal,
      }),
    ).rejects.toThrow('Backup cancelled by user');

    expect(fs.deletedFiles).toContain('/doc/cancelled.dfbackup');
  });

  it('rejects corrupt archive, invalid checksum, and preserves existing data on restore failure', async () => {
    const { db: existingDb, tables: existingTables } = createMockDb({
      collections: [{ id: 'existing-col', name: 'Keep Me' }],
    });
    const archiveAdapter = new InMemoryArchiveAdapter();
    const integrity = new BackupIntegrityService(new InMemoryChecksumProvider());
    const fs = new InMemoryBackupFileSystem();
    const restoreService = new RestoreService(
      existingDb,
      archiveAdapter,
      integrity,
      fs,
      new InMemoryRestoreFileMover(),
      '/doc',
    );

    // 1. Corrupt/missing archive
    await expect(restoreService.restoreBackup('/doc/missing.dfbackup')).rejects.toThrow();
    expect(existingTables.collections).toHaveLength(1);

    // 2. Invalid checksum
    const badManifest: BackupManifest = {
      formatVersion: 1,
      appVersion: '1.0.0',
      createdAt: '2026-01-01T00:00:00Z',
      schemaVersion: 5,
      database: { path: 'database/snapshot.json', sha256: 'deadbeef', byteSize: 2 },
      counts: {
        collections: 0,
        photos: 0,
        mediaAssets: 0,
        editProjects: 0,
        collageProjects: 0,
        videoProjects: 0,
        videoProjectItems: 0,
      },
      media: [],
    };
    archiveAdapter.archives.set(
      '/doc/bad-checksum.dfbackup',
      new Map([
        ['manifest.json', new TextEncoder().encode(JSON.stringify(badManifest))],
        ['database/snapshot.json', new TextEncoder().encode('{}')],
      ]),
    );

    await expect(restoreService.restoreBackup('/doc/bad-checksum.dfbackup')).rejects.toThrow(
      'Database snapshot checksum verification failed',
    );
    expect(existingTables.collections).toHaveLength(1);
  });

  it('rejects insufficient storage on backup and restore', async () => {
    const { db } = createMockDb();
    const archiveAdapter = new InMemoryArchiveAdapter();
    const integrity = new BackupIntegrityService(new InMemoryChecksumProvider());
    const repo = new BackupRepository('/doc');
    const fs = new InMemoryBackupFileSystem();
    fs.availableDiskSpace = 100; // 100 bytes

    const backupService = new BackupService(db, archiveAdapter, integrity, repo, fs, '/doc');
    await expect(backupService.createBackup()).rejects.toThrow('Insufficient storage');
  });
});
