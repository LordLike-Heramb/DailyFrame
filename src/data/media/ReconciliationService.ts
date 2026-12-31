import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { MediaAssetId, PhotoId } from '@/domain/value-objects/Id';

import type { PhotoStorage } from './PhotoStorage';

export interface ReconciliationReport {
  readonly cleanedTempFiles: string[];
  readonly orphanedFiles: string[];
  readonly missingFiles: { assetId: MediaAssetId; relativePath: string }[];
  readonly corruptedFiles: {
    assetId: MediaAssetId;
    relativePath: string;
    expectedBytes: number;
    actualBytes: number;
  }[];
  readonly duplicateAssetReferences: { relativePath: string; assetIds: MediaAssetId[] }[];
  readonly orphanedPhotoReferences: { photoId: PhotoId; originalAssetId: MediaAssetId }[];
  readonly fsErrors: { target: string; message: string }[];
  readonly isClean: boolean;
}

export class ReconciliationService {
  constructor(
    private readonly photoRepo: PhotoRepository,
    private readonly photoStorage: PhotoStorage,
  ) {}

  async reconcile(): Promise<ReconciliationReport> {
    const cleanedTempFiles: string[] = [];
    const orphanedFiles: string[] = [];
    const missingFiles: { assetId: MediaAssetId; relativePath: string }[] = [];
    const corruptedFiles: {
      assetId: MediaAssetId;
      relativePath: string;
      expectedBytes: number;
      actualBytes: number;
    }[] = [];
    const duplicateAssetReferences: { relativePath: string; assetIds: MediaAssetId[] }[] = [];
    const orphanedPhotoReferences: { photoId: PhotoId; originalAssetId: MediaAssetId }[] = [];
    const fsErrors: { target: string; message: string }[] = [];

    let diskFiles: string[] = [];
    try {
      diskFiles = await this.photoStorage.listOriginalFiles();
    } catch (error) {
      fsErrors.push({
        target: this.photoStorage.getOriginalsDir(),
        message: error instanceof Error ? error.message : String(error),
      });
    }

    const nonTempDiskFiles = new Set<string>();
    for (const filename of diskFiles) {
      if (filename.endsWith('.tmp')) {
        try {
          await this.photoStorage.deleteTempFile(filename);
          cleanedTempFiles.push(filename);
        } catch (error) {
          fsErrors.push({
            target: filename,
            message: error instanceof Error ? error.message : String(error),
          });
        }
      } else {
        nonTempDiskFiles.add(`media/originals/${filename}`);
      }
    }

    const [assets, photos] = await Promise.all([
      this.photoRepo.listAllMediaAssets(),
      this.photoRepo.listAllPhotos(),
    ]);

    const assetsByPath = new Map<string, MediaAssetId[]>();
    const assetIds = new Set<MediaAssetId>();

    for (const asset of assets) {
      assetIds.add(asset.id);
      const list = assetsByPath.get(asset.relativePath) ?? [];
      list.push(asset.id);
      assetsByPath.set(asset.relativePath, list);

      try {
        const exists = await this.photoStorage.fileExists(asset.relativePath);
        if (!exists) {
          missingFiles.push({ assetId: asset.id, relativePath: asset.relativePath });
          continue;
        }

        const actualBytes = await this.photoStorage.getFileSize(asset.relativePath);
        if (actualBytes <= 0 || actualBytes !== asset.byteSize) {
          corruptedFiles.push({
            assetId: asset.id,
            relativePath: asset.relativePath,
            expectedBytes: asset.byteSize,
            actualBytes,
          });
        }
      } catch (error) {
        fsErrors.push({
          target: asset.relativePath,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }

    for (const [relativePath, ids] of assetsByPath.entries()) {
      if (ids.length > 1) {
        duplicateAssetReferences.push({ relativePath, assetIds: ids });
      }
    }

    for (const diskPath of nonTempDiskFiles) {
      if (!assetsByPath.has(diskPath)) {
        orphanedFiles.push(diskPath);
      }
    }

    for (const photo of photos) {
      if (!assetIds.has(photo.originalAssetId)) {
        orphanedPhotoReferences.push({
          photoId: photo.id,
          originalAssetId: photo.originalAssetId,
        });
      }
    }

    const isClean =
      cleanedTempFiles.length === 0 &&
      orphanedFiles.length === 0 &&
      missingFiles.length === 0 &&
      corruptedFiles.length === 0 &&
      duplicateAssetReferences.length === 0 &&
      orphanedPhotoReferences.length === 0 &&
      fsErrors.length === 0;

    return {
      cleanedTempFiles,
      orphanedFiles,
      missingFiles,
      corruptedFiles,
      duplicateAssetReferences,
      orphanedPhotoReferences,
      fsErrors,
      isClean,
    };
  }
}
