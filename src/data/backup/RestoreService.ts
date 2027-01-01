import { File, Paths } from 'expo-file-system';

import type { DatabaseExecutor } from '@/data/database/types';
import {
  checkBackupCompatibility,
  MAX_SUPPORTED_SCHEMA_VERSION,
  type BackupCompatibilityResult,
  type BackupManifest,
} from '@/domain/backup/BackupManifest';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import { getAppConfig } from '@/shared/config/env';

import type { BackupArchiveAdapter } from './BackupArchiveAdapter';
import type { BackupIntegrityService } from './BackupIntegrityService';
import type { BackupFileSystem, DatabaseSnapshot } from './BackupService';
import { ExpoBackupFileSystem } from './BackupService';

export interface RestoreInspection {
  readonly manifest: BackupManifest;
  readonly compatibility: BackupCompatibilityResult;
  readonly requiredBytes: number;
  readonly availableBytes: number | null;
  readonly hasSufficientStorage: boolean;
}

export interface RestoreProgress {
  readonly phase: 'inspecting' | 'extracting' | 'verifying' | 'committing' | 'complete';
  readonly completed: number;
  readonly total: number;
  readonly message: string;
}

export interface RestoreFileMover {
  copyFile(fromPath: string, toPath: string): Promise<void>;
  readText(filePath: string): Promise<string>;
}

export class ExpoRestoreFileMover implements RestoreFileMover {
  async copyFile(fromPath: string, toPath: string): Promise<void> {
    const dest = new File(toPath);
    if (dest.exists) {
      dest.delete();
    }
    await new File(fromPath).copy(dest);
  }

  async readText(filePath: string): Promise<string> {
    return new File(filePath).text();
  }
}

export class RestoreService {
  private readonly baseDir: string;

  constructor(
    private readonly db: DatabaseExecutor,
    private readonly archiveAdapter: BackupArchiveAdapter,
    private readonly integrityService: BackupIntegrityService,
    private readonly fs: BackupFileSystem = new ExpoBackupFileSystem(),
    private readonly mover: RestoreFileMover = new ExpoRestoreFileMover(),
    baseDir: string = Paths.document.uri,
  ) {
    this.baseDir = baseDir.endsWith('/') ? baseDir.slice(0, -1) : baseDir;
  }

  async inspectBackup(archivePath: string): Promise<RestoreInspection> {
    const config = getAppConfig();
    const { manifest } = await this.archiveAdapter.inspectArchive(archivePath);
    const compatibility = checkBackupCompatibility(
      manifest,
      config.appVersion,
      MAX_SUPPORTED_SCHEMA_VERSION,
    );

    const mediaBytes = manifest.media.reduce((sum, m) => sum + m.byteSize, 0);
    const requiredBytes = manifest.database.byteSize + mediaBytes + 1024 * 1024;
    const availableBytes = await this.fs.getAvailableDiskSpace();
    const hasSufficientStorage = availableBytes === null || availableBytes >= requiredBytes;

    return {
      manifest,
      compatibility,
      requiredBytes,
      availableBytes,
      hasSufficientStorage,
    };
  }

  async restoreBackup(
    archivePath: string,
    options?: {
      onProgress?: (progress: RestoreProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<BackupManifest> {
    const stagingDir = `${this.baseDir}/restore-staging-${Date.now()}`;

    try {
      options?.onProgress?.({
        phase: 'inspecting',
        completed: 0,
        total: 1,
        message: 'Inspecting backup archive...',
      });

      const inspection = await this.inspectBackup(archivePath);
      if (!inspection.compatibility.compatible) {
        throw new PersistenceError('VALIDATION_ERROR', inspection.compatibility.errors.join(' '));
      }
      if (!inspection.hasSufficientStorage) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Insufficient storage for restore. Required: ${inspection.requiredBytes} bytes.`,
        );
      }

      await this.fs.ensureDirectory(stagingDir);

      options?.onProgress?.({
        phase: 'extracting',
        completed: 0,
        total: 1,
        message: 'Extracting backup to staging...',
      });

      await this.archiveAdapter.extractAll(archivePath, stagingDir, {
        signal: options?.signal,
        onProgress: (p) => {
          options?.onProgress?.({
            phase: 'extracting',
            completed: p.completedEntries,
            total: p.totalEntries,
            message: `Extracting ${p.currentEntry}...`,
          });
        },
      });

      options?.onProgress?.({
        phase: 'verifying',
        completed: 0,
        total: 1 + inspection.manifest.media.length,
        message: 'Verifying SHA-256 checksums...',
      });

      await this.integrityService.verifyManifestChecksums(
        inspection.manifest,
        stagingDir,
        (completed, total) => {
          options?.onProgress?.({
            phase: 'verifying',
            completed,
            total,
            message: 'Verifying file integrity...',
          });
        },
      );

      const snapshotRaw = await this.mover.readText(
        `${stagingDir}/${inspection.manifest.database.path}`,
      );
      const snapshot = JSON.parse(snapshotRaw) as DatabaseSnapshot;

      const stagedMediaPaths = new Set(inspection.manifest.media.map((m) => m.relativePath));
      for (const asset of snapshot.media_assets) {
        const relPath = asset.relative_path;
        if (typeof relPath !== 'string' || !stagedMediaPaths.has(relPath)) {
          throw new PersistenceError(
            'VALIDATION_ERROR',
            `Missing media file for MediaAsset ${String(asset.id)}: ${String(relPath)}`,
          );
        }
      }

      options?.onProgress?.({
        phase: 'committing',
        completed: 0,
        total: 1,
        message: 'Committing restored database and media...',
      });

      for (const media of inspection.manifest.media) {
        const stagedPath = `${stagingDir}/${media.relativePath}`;
        const destPath = `${this.baseDir}/${media.relativePath}`;
        const parentDir = destPath.slice(0, destPath.lastIndexOf('/'));
        await this.fs.ensureDirectory(parentDir);
        await this.mover.copyFile(stagedPath, destPath);
      }

      // Last step: the database only changes once every file is in place.
      await this.commitDatabaseSnapshot(snapshot);

      options?.onProgress?.({
        phase: 'complete',
        completed: 1,
        total: 1,
        message: 'Restore complete',
      });

      return inspection.manifest;
    } finally {
      await this.fs.deleteDirectoryIfExists(stagingDir);
    }
  }

  private async commitDatabaseSnapshot(snapshot: DatabaseSnapshot): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      // foreign_keys cannot be toggled inside a transaction; defer the checks to commit instead.
      await this.db.execAsync('PRAGMA defer_foreign_keys = ON;');
      await this.db.runAsync('DELETE FROM video_project_items;');
      await this.db.runAsync('DELETE FROM video_projects;');
      await this.db.runAsync('DELETE FROM collage_projects;');
      await this.db.runAsync('DELETE FROM edit_projects;');
      await this.db.runAsync('DELETE FROM photos;');
      await this.db.runAsync('DELETE FROM media_assets;');
      await this.db.runAsync('DELETE FROM collections;');

      await this.insertRows('collections', snapshot.collections);
      await this.insertRows('media_assets', snapshot.media_assets);
      await this.insertRows('photos', snapshot.photos);
      await this.insertRows('edit_projects', snapshot.edit_projects);
      await this.insertRows('collage_projects', snapshot.collage_projects);
      await this.insertRows('video_projects', snapshot.video_projects);
      await this.insertRows('video_project_items', snapshot.video_project_items);
    });
  }

  private async insertRows(
    tableName: string,
    rows: readonly Record<string, unknown>[],
  ): Promise<void> {
    for (const row of rows) {
      const columns = Object.keys(row);
      if (columns.length === 0) {
        continue;
      }
      const placeholders = columns.map(() => '?').join(', ');
      const values = columns.map((col) => row[col]);
      await this.db.runAsync(
        `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders});`,
        values as (string | number | null)[],
      );
    }
  }
}
