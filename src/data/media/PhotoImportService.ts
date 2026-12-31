import type { DatabaseExecutor } from '@/data/database/types';
import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { ImportSource, MediaAsset, Photo } from '@/domain/entities/Photo';
import { asMediaAssetId, generateId, type CollectionId } from '@/domain/value-objects/Id';
import { assertNotFutureLocalDate, type LocalDate } from '@/domain/value-objects/LocalDate';

import type { PhotoStorage } from './PhotoStorage';

export interface ImportPhotoRequest {
  readonly sourceUri: string;
  readonly extension: string;
  readonly mimeType: string;
  readonly collectionId: CollectionId;
  readonly collectionTimezoneId: string;
  readonly assignedLocalDate: LocalDate;
  readonly capturedAtUtc?: string | null;
  readonly captureTimezoneOffsetMinutes?: number | null;
  readonly importSource: ImportSource;
  readonly width?: number | null;
  readonly height?: number | null;
}

export interface ImportPhotoResult {
  readonly photo: Photo;
  readonly mediaAsset: MediaAsset;
  readonly deduplicated: boolean;
}

export class PhotoImportService {
  private readonly inFlightByChecksum = new Map<string, Promise<ImportPhotoResult>>();

  constructor(
    private readonly db: DatabaseExecutor,
    private readonly photoRepo: PhotoRepository,
    private readonly photoStorage: PhotoStorage,
  ) {}

  async importPhoto(
    request: ImportPhotoRequest,
    now: Date = new Date(),
  ): Promise<ImportPhotoResult> {
    assertNotFutureLocalDate(request.assignedLocalDate, request.collectionTimezoneId, now);

    const checksum = await this.photoStorage.computeChecksum(request.sourceUri);

    const existingFlight = this.inFlightByChecksum.get(checksum);
    if (existingFlight) {
      await existingFlight.catch(() => undefined);
    }

    const importPromise = this.executeImport(request, checksum, now);
    this.inFlightByChecksum.set(checksum, importPromise);

    try {
      return await importPromise;
    } finally {
      if (this.inFlightByChecksum.get(checksum) === importPromise) {
        this.inFlightByChecksum.delete(checksum);
      }
    }
  }

  private async executeImport(
    request: ImportPhotoRequest,
    checksum: string,
    now: Date,
  ): Promise<ImportPhotoResult> {
    const existingAsset = await this.photoRepo.findMediaAssetByChecksum(checksum);
    if (existingAsset && (await this.photoStorage.fileExists(existingAsset.relativePath))) {
      const photo = await this.photoRepo.createPhoto(
        {
          collectionId: request.collectionId,
          originalAssetId: existingAsset.id,
          assignedLocalDate: request.assignedLocalDate,
          capturedAtUtc: request.capturedAtUtc ?? null,
          captureTimezoneOffsetMinutes: request.captureTimezoneOffsetMinutes ?? null,
          importSource: request.importSource,
          width: request.width ?? existingAsset.width,
          height: request.height ?? existingAsset.height,
        },
        request.collectionTimezoneId,
        now,
      );

      return { photo, mediaAsset: existingAsset, deduplicated: true };
    }

    const assetId = asMediaAssetId(generateId());
    const stored = await this.photoStorage.saveOriginal(
      request.sourceUri,
      assetId,
      request.extension,
    );

    try {
      let createdAsset: MediaAsset | null = null;
      let createdPhoto: Photo | null = null;

      await this.db.withTransactionAsync(async () => {
        createdAsset = await this.photoRepo.createMediaAsset({
          relativePath: stored.relativePath,
          mediaType: 'image',
          role: 'original',
          mimeType: request.mimeType,
          byteSize: stored.byteSize,
          checksum,
          width: request.width ?? null,
          height: request.height ?? null,
        });

        createdPhoto = await this.photoRepo.createPhoto(
          {
            collectionId: request.collectionId,
            originalAssetId: createdAsset.id,
            assignedLocalDate: request.assignedLocalDate,
            capturedAtUtc: request.capturedAtUtc ?? null,
            captureTimezoneOffsetMinutes: request.captureTimezoneOffsetMinutes ?? null,
            importSource: request.importSource,
            width: request.width ?? null,
            height: request.height ?? null,
          },
          request.collectionTimezoneId,
          now,
        );
      });

      if (!createdAsset || !createdPhoto) {
        throw new Error('Transaction completed without creating media asset and photo');
      }

      return { photo: createdPhoto, mediaAsset: createdAsset, deduplicated: false };
    } catch (error) {
      await this.photoStorage
        .deleteOriginalByRelativePath(stored.relativePath)
        .catch(() => undefined);
      throw error;
    }
  }
}
