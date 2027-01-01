import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { MediaAsset, MediaRole, Photo } from '@/domain/entities/Photo';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import { generateId, type CollectionId } from '@/domain/value-objects/Id';
import { todayInTimezone } from '@/domain/value-objects/LocalDate';

export type ExportFormat = 'png' | 'jpeg';

export interface ExportOptions {
  readonly role: Extract<MediaRole, 'edited' | 'collage'>;
  readonly format: ExportFormat;
  readonly width: number;
  readonly height: number;
  readonly quality?: number; // 0-100 for JPEG
  readonly collectionId?: CollectionId;
  readonly collectionTimezoneId?: string;
}

export interface ExportResult {
  readonly mediaAsset: MediaAsset;
  readonly photo: Photo | null;
  readonly fileUri: string;
}

export interface ExportFileWriter {
  writeBytes(dirPath: string, fileName: string, bytes: Uint8Array): Promise<string>;
}

export class ExpoExportFileWriter implements ExportFileWriter {
  async writeBytes(dirPath: string, fileName: string, bytes: Uint8Array): Promise<string> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      dir.create({ intermediates: true });
    }
    const filePath = `${dirPath}/${fileName}`;
    const file = new File(filePath);
    await file.write(bytes);
    return filePath;
  }
}

export class MediaExportService {
  private readonly baseDir: string;

  constructor(
    private readonly photoRepo: PhotoRepository,
    private readonly writer: ExportFileWriter = new ExpoExportFileWriter(),
    baseDir: string = Paths.document.uri,
  ) {
    this.baseDir = baseDir.endsWith('/') ? baseDir.slice(0, -1) : baseDir;
  }

  async exportBytes(bytes: Uint8Array, options: ExportOptions): Promise<ExportResult> {
    if (bytes.byteLength === 0) {
      throw new PersistenceError('VALIDATION_ERROR', 'Exported image data is empty');
    }

    const subDir = options.role === 'collage' ? 'media/collages' : 'media/edited';
    const dirPath = `${this.baseDir}/${subDir}`;
    const assetId = generateId();
    const ext = options.format === 'png' ? 'png' : 'jpg';
    const mimeType = options.format === 'png' ? 'image/png' : 'image/jpeg';
    const fileName = `${assetId}.${ext}`;
    const relativePath = `${subDir}/${fileName}`;

    const fileUri = await this.writer.writeBytes(dirPath, fileName, bytes);

    const mediaAsset = await this.photoRepo.createMediaAsset({
      relativePath,
      mediaType: 'image',
      role: options.role,
      mimeType,
      byteSize: bytes.byteLength,
      checksum: null,
      width: options.width,
      height: options.height,
    });

    let photo: Photo | null = null;
    if (options.role === 'collage' && options.collectionId && options.collectionTimezoneId) {
      const today = todayInTimezone(options.collectionTimezoneId);
      photo = await this.photoRepo.createPhoto(
        {
          collectionId: options.collectionId,
          originalAssetId: mediaAsset.id,
          assignedLocalDate: today,
          importSource: 'gallery',
          width: options.width,
          height: options.height,
        },
        options.collectionTimezoneId,
      );
    }

    return { mediaAsset, photo, fileUri };
  }

  async shareFile(fileUri: string): Promise<boolean> {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      return false;
    }
    await Sharing.shareAsync(fileUri);
    return true;
  }
}
