import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { VideoProjectRepository } from '@/data/studio/VideoProjectRepository';
import type { MediaAsset } from '@/domain/entities/Photo';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import type { VideoTimelineManifest } from '@/domain/studio/video/VideoTimelineManifest';
import { generateId } from '@/domain/value-objects/Id';

import type { VideoRendererAdapter, VideoRenderProgress } from './VideoRendererAdapter';

export interface VideoExportFileSystem {
  ensureDirectory(dirPath: string): Promise<void>;
  moveFile(fromPath: string, toPath: string): Promise<void>;
  deleteFileIfExists(filePath: string): Promise<void>;
}

export class ExpoVideoExportFileSystem implements VideoExportFileSystem {
  async ensureDirectory(dirPath: string): Promise<void> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      dir.create({ intermediates: true });
    }
  }

  async moveFile(fromPath: string, toPath: string): Promise<void> {
    const source = new File(fromPath);
    const dest = new File(toPath);
    source.move(dest);
  }

  async deleteFileIfExists(filePath: string): Promise<void> {
    const file = new File(filePath);
    if (file.exists) {
      file.delete();
    }
  }
}

export interface VideoExportResult {
  readonly mediaAsset: MediaAsset;
  readonly fileUri: string;
}

export class VideoExportService {
  private readonly baseDir: string;

  constructor(
    private readonly photoRepo: PhotoRepository,
    private readonly videoProjectRepo: VideoProjectRepository,
    private readonly renderer: VideoRendererAdapter,
    private readonly fs: VideoExportFileSystem = new ExpoVideoExportFileSystem(),
    baseDir: string = Paths.document.uri,
  ) {
    this.baseDir = baseDir.endsWith('/') ? baseDir.slice(0, -1) : baseDir;
  }

  async exportVideo(
    manifest: VideoTimelineManifest,
    onProgress: (progress: VideoRenderProgress) => void,
    abortSignal?: AbortSignal,
  ): Promise<VideoExportResult> {
    if (manifest.segments.length === 0) {
      throw new PersistenceError('VALIDATION_ERROR', 'Cannot export an empty video timeline');
    }

    const supported = await this.renderer.isSupported();
    if (!supported) {
      throw new PersistenceError(
        'STORAGE_ERROR',
        `Video renderer "${this.renderer.engineName}" is not supported on this device`,
      );
    }

    const tempDir = `${this.baseDir}/cache/video-exports`;
    const videosDir = `${this.baseDir}/media/videos`;
    const assetId = generateId();
    const fileName = `${assetId}.mp4`;
    const tempOutputPath = `${tempDir}/${fileName}.tmp`;
    const finalPath = `${videosDir}/${fileName}`;
    const relativePath = `media/videos/${fileName}`;

    await this.fs.ensureDirectory(tempDir);
    await this.fs.ensureDirectory(videosDir);
    await this.videoProjectRepo.updateStatus(manifest.projectId, 'exporting', {
      exportProgress: 0,
      lastError: null,
    });

    try {
      const renderResult = await this.renderer.render(
        manifest,
        tempOutputPath,
        (progress) => {
          onProgress(progress);
        },
        abortSignal,
      );

      if (abortSignal?.aborted) {
        throw new PersistenceError('VALIDATION_ERROR', 'Video export cancelled');
      }

      await this.fs.moveFile(tempOutputPath, finalPath);

      const mediaAsset = await this.photoRepo.createMediaAsset({
        relativePath,
        mediaType: 'video',
        role: 'video',
        mimeType: 'video/mp4',
        byteSize: renderResult.byteSize,
        checksum: null,
        width: renderResult.width,
        height: renderResult.height,
      });

      await this.videoProjectRepo.updateStatus(manifest.projectId, 'exported', {
        exportProgress: 1,
        exportedAssetId: mediaAsset.id,
        lastError: null,
      });

      return { mediaAsset, fileUri: finalPath };
    } catch (error) {
      await this.fs.deleteFileIfExists(tempOutputPath);

      if (abortSignal?.aborted) {
        await this.videoProjectRepo.updateStatus(manifest.projectId, 'draft', {
          exportProgress: 0,
          lastError: null,
        });
      } else {
        await this.videoProjectRepo.updateStatus(manifest.projectId, 'failed', {
          exportProgress: 0,
          lastError: error instanceof Error ? error.message : 'Video export failed',
        });
      }

      throw error;
    }
  }

  async shareVideo(fileUri: string): Promise<void> {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      throw new PersistenceError('STORAGE_ERROR', 'OS sharing is not available on this device');
    }
    await Sharing.shareAsync(fileUri, { mimeType: 'video/mp4' });
  }
}
