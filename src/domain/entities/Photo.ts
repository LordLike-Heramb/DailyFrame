import type { CollectionId, MediaAssetId, PhotoId } from '../value-objects/Id';
import type { LocalDate } from '../value-objects/LocalDate';

export type ImportSource = 'camera' | 'gallery' | 'restore';
export type MediaRole = 'original' | 'thumbnail' | 'edited' | 'collage' | 'video' | 'proxy';

export interface MediaAsset {
  readonly id: MediaAssetId;
  readonly relativePath: string;
  readonly mediaType: 'image' | 'video';
  readonly role: MediaRole;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly checksum: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly createdAt: string;
}

export interface Photo {
  readonly id: PhotoId;
  readonly collectionId: CollectionId;
  readonly originalAssetId: MediaAssetId;
  readonly assignedLocalDate: LocalDate;
  readonly capturedAtUtc: string | null;
  readonly captureTimezoneOffsetMinutes: number | null;
  readonly importSource: ImportSource;
  readonly width: number | null;
  readonly height: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreatePhotoInput {
  readonly collectionId: CollectionId;
  readonly originalAssetId: MediaAssetId;
  readonly assignedLocalDate: LocalDate;
  readonly capturedAtUtc?: string | null;
  readonly captureTimezoneOffsetMinutes?: number | null;
  readonly importSource: ImportSource;
  readonly width?: number | null;
  readonly height?: number | null;
}

/**
 * Deterministic chronological ordering:
 * 1. capturedAtUtc ascending (nulls fall back to createdAt)
 * 2. createdAt ascending
 * 3. id ascending
 */
export function sortPhotosChronologically(photos: readonly Photo[]): Photo[] {
  return [...photos].sort((a, b) => {
    const aTime = a.capturedAtUtc ?? a.createdAt;
    const bTime = b.capturedAtUtc ?? b.createdAt;
    if (aTime !== bTime) {
      return aTime < bTime ? -1 : 1;
    }
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
