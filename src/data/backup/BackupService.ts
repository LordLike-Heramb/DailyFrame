import { Directory, File, Paths } from 'expo-file-system';

import type { DatabaseExecutor } from '@/data/database/types';
import {
  BACKUP_FORMAT_VERSION,
  isValidRelativeMediaPath,
  type BackupCounts,
  type BackupManifest,
  type BackupMediaEntry,
} from '@/domain/backup/BackupManifest';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import { getAppConfig } from '@/shared/config/env';

import type { ArchiveEntryInput, BackupArchiveAdapter } from './BackupArchiveAdapter';
import type { BackupIntegrityService } from './BackupIntegrityService';
import type { BackupRepository } from './BackupRepository';

export const PERSISTENT_MEDIA_SUBDIRS = [
  'media/originals',
  'media/edited',
  'media/collages',
  'media/videos',
] as const;

export interface BackupProgress {
  readonly phase: 'preparing' | 'snapshotting' | 'archiving' | 'validating' | 'complete';
  readonly completed: number;
  readonly total: number;
  readonly message: string;
}

export interface BackupResult {
  readonly archivePath: string;
  readonly manifest: BackupManifest;
  readonly archiveByteSize: number;
}

export interface BackupFileSystem {
  ensureDirectory(dirPath: string): Promise<void>;
  deleteDirectoryIfExists(dirPath: string): Promise<void>;
  deleteFileIfExists(filePath: string): Promise<void>;
  exists(filePath: string): Promise<boolean>;
  getFileSize(filePath: string): Promise<number>;
  listFiles(dirPath: string): Promise<string[]>;
  getAvailableDiskSpace(): Promise<number | null>;
}

export class ExpoBackupFileSystem implements BackupFileSystem {
  async ensureDirectory(dirPath: string): Promise<void> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      dir.create({ intermediates: true });
    }
  }

  async deleteDirectoryIfExists(dirPath: string): Promise<void> {
    const dir = new Directory(dirPath);
    if (dir.exists) {
      dir.delete();
    }
  }

  async deleteFileIfExists(filePath: string): Promise<void> {
    const file = new File(filePath);
    if (file.exists) {
      file.delete();
    }
  }

  async exists(filePath: string): Promise<boolean> {
    return new File(filePath).exists;
  }

  async getFileSize(filePath: string): Promise<number> {
    const file = new File(filePath);
    return file.size ?? 0;
  }

  async listFiles(dirPath: string): Promise<string[]> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      return [];
    }
    return dir.list().map((entry) => entry.name);
  }

  async getAvailableDiskSpace(): Promise<number | null> {
    try {
      const space = Paths.availableDiskSpace;
      return typeof space === 'number' && Number.isFinite(space) ? space : null;
    } catch {
      return null;
    }
  }
}

export interface DatabaseSnapshot {
  readonly schema_migrations: readonly Record<string, unknown>[];
  readonly collections: readonly Record<string, unknown>[];
  readonly media_assets: readonly Record<string, unknown>[];
  readonly photos: readonly Record<string, unknown>[];
  readonly edit_projects: readonly Record<string, unknown>[];
  readonly collage_projects: readonly Record<string, unknown>[];
  readonly video_projects: readonly Record<string, unknown>[];
  readonly video_project_items: readonly Record<string, unknown>[];
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new PersistenceError('VALIDATION_ERROR', 'Backup cancelled by user');
  }
}

export class BackupService {
  private readonly baseDir: string;

  constructor(
    private readonly db: DatabaseExecutor,
    private readonly archiveAdapter: BackupArchiveAdapter,
    private readonly integrityService: BackupIntegrityService,
    private readonly backupRepo: BackupRepository,
    private readonly fs: BackupFileSystem = new ExpoBackupFileSystem(),
    baseDir: string = Paths.document.uri,
  ) {
    this.baseDir = baseDir.endsWith('/') ? baseDir.slice(0, -1) : baseDir;
  }

  async estimateBackupSize(): Promise<{ totalBytes: number; fileCount: number }> {
    let totalBytes = 0;
    let fileCount = 0;
    for (const subDir of PERSISTENT_MEDIA_SUBDIRS) {
      const dirPath = `${this.baseDir}/${subDir}`;
      const names = await this.fs.listFiles(dirPath);
      for (const name of names) {
        if (name.endsWith('.tmp')) {
          continue;
        }
        const size = await this.fs.getFileSize(`${dirPath}/${name}`);
        totalBytes += size;
        fileCount += 1;
      }
    }
    return { totalBytes, fileCount };
  }

  async createBackup(options?: {
    outputArchivePath?: string;
    onProgress?: (progress: BackupProgress) => void;
    signal?: AbortSignal;
  }): Promise<BackupResult> {
    const config = getAppConfig();
    const tempDir = `${this.baseDir}/backup-tmp-${Date.now()}`;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputArchivePath =
      options?.outputArchivePath ?? `${this.baseDir}/dailyframe-backup-${timestamp}.dfbackup`;

    try {
      assertNotAborted(options?.signal);
      options?.onProgress?.({
        phase: 'preparing',
        completed: 0,
        total: 1,
        message: 'Calculating backup size and checking storage...',
      });

      const estimate = await this.estimateBackupSize();
      const availableSpace = await this.fs.getAvailableDiskSpace();
      const requiredWithMargin = Math.ceil(estimate.totalBytes * 1.1) + 1024 * 1024;
      if (availableSpace !== null && availableSpace < requiredWithMargin) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Insufficient storage for backup. Required: ${requiredWithMargin} bytes, available: ${availableSpace} bytes.`,
        );
      }

      await this.fs.ensureDirectory(tempDir);

      assertNotAborted(options?.signal);
      options?.onProgress?.({
        phase: 'snapshotting',
        completed: 0,
        total: 1,
        message: 'Creating consistent database snapshot...',
      });

      const snapshot = await this.exportDatabaseSnapshot();
      const snapshotJson = JSON.stringify(snapshot);
      const snapshotBytes = new TextEncoder().encode(snapshotJson);
      const snapshotSha256 = await this.integrityService.computeBytesSha256(snapshotBytes);

      const schemaVersion = snapshot.schema_migrations.reduce((max, row) => {
        const v = typeof row.version === 'number' ? row.version : 0;
        return Math.max(max, v);
      }, 0);

      const counts: BackupCounts = {
        collections: snapshot.collections.length,
        photos: snapshot.photos.length,
        mediaAssets: snapshot.media_assets.length,
        editProjects: snapshot.edit_projects.length,
        collageProjects: snapshot.collage_projects.length,
        videoProjects: snapshot.video_projects.length,
        videoProjectItems: snapshot.video_project_items.length,
      };

      const assetIdByPath = new Map<string, string>();
      for (const asset of snapshot.media_assets) {
        if (typeof asset.relative_path === 'string' && typeof asset.id === 'string') {
          assetIdByPath.set(asset.relative_path, asset.id);
        }
      }

      const mediaEntries: BackupMediaEntry[] = [];
      const archiveEntries: ArchiveEntryInput[] = [];

      for (const subDir of PERSISTENT_MEDIA_SUBDIRS) {
        const dirPath = `${this.baseDir}/${subDir}`;
        const names = await this.fs.listFiles(dirPath);
        for (const name of names) {
          assertNotAborted(options?.signal);
          if (name.endsWith('.tmp')) {
            continue;
          }
          const relativePath = `${subDir}/${name}`;
          if (!isValidRelativeMediaPath(relativePath)) {
            continue;
          }
          const fullPath = `${this.baseDir}/${relativePath}`;
          const byteSize = await this.fs.getFileSize(fullPath);
          const sha256 = await this.integrityService.computeFileSha256(fullPath);

          mediaEntries.push({
            relativePath,
            byteSize,
            sha256,
            mediaAssetId: assetIdByPath.get(relativePath),
          });
          archiveEntries.push({
            entryPath: relativePath,
            sourceFilePath: fullPath,
          });
        }
      }

      const manifest: BackupManifest = {
        formatVersion: BACKUP_FORMAT_VERSION,
        appVersion: config.appVersion,
        createdAt: new Date().toISOString(),
        schemaVersion,
        database: {
          path: 'database/snapshot.json',
          sha256: snapshotSha256,
          byteSize: snapshotBytes.byteLength,
        },
        counts,
        media: mediaEntries,
      };

      const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
      const allEntries: ArchiveEntryInput[] = [
        { entryPath: 'manifest.json', bytes: manifestBytes },
        { entryPath: 'database/snapshot.json', bytes: snapshotBytes },
        ...archiveEntries,
      ];

      options?.onProgress?.({
        phase: 'archiving',
        completed: 0,
        total: allEntries.length,
        message: 'Writing backup archive...',
      });

      const archiveByteSize = await this.archiveAdapter.createArchive(
        allEntries,
        outputArchivePath,
        {
          signal: options?.signal,
          onProgress: (p) => {
            options?.onProgress?.({
              phase: 'archiving',
              completed: p.completedEntries,
              total: p.totalEntries,
              message: `Archiving ${p.currentEntry}...`,
            });
          },
        },
      );

      assertNotAborted(options?.signal);
      options?.onProgress?.({
        phase: 'validating',
        completed: 0,
        total: 1,
        message: 'Validating archive integrity...',
      });

      await this.archiveAdapter.inspectArchive(outputArchivePath);

      await this.backupRepo.saveMetadata({
        lastBackupAt: manifest.createdAt,
        lastBackupFormatVersion: manifest.formatVersion,
        lastBackupAppVersion: manifest.appVersion,
      });

      options?.onProgress?.({
        phase: 'complete',
        completed: 1,
        total: 1,
        message: 'Backup complete',
      });

      return {
        archivePath: outputArchivePath,
        manifest,
        archiveByteSize,
      };
    } catch (error) {
      await this.fs.deleteFileIfExists(outputArchivePath);
      throw error;
    } finally {
      await this.fs.deleteDirectoryIfExists(tempDir);
    }
  }

  private async exportDatabaseSnapshot(): Promise<DatabaseSnapshot> {
    let snapshot: DatabaseSnapshot | null = null;

    await this.db.withTransactionAsync(async () => {
      const [
        schema_migrations,
        collections,
        media_assets,
        photos,
        edit_projects,
        collage_projects,
        video_projects,
        video_project_items,
      ] = await Promise.all([
        this.db.getAllAsync<Record<string, unknown>>(
          'SELECT * FROM schema_migrations ORDER BY version ASC;',
        ),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM collections;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM media_assets;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM photos;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM edit_projects;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM collage_projects;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM video_projects;'),
        this.db.getAllAsync<Record<string, unknown>>('SELECT * FROM video_project_items;'),
      ]);

      snapshot = {
        schema_migrations,
        collections,
        media_assets,
        photos,
        edit_projects,
        collage_projects,
        video_projects,
        video_project_items,
      };
    });

    if (!snapshot) {
      throw new PersistenceError('VALIDATION_ERROR', 'Failed to export database snapshot');
    }

    return snapshot;
  }
}
