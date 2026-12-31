import { sortPhotosChronologically, type Photo } from '@/domain/entities/Photo';
import type { PhotoId } from '@/domain/value-objects/Id';

import type { VideoSourceScope } from './VideoProject';

export function filterPhotosByScope(
  photos: readonly Photo[],
  scope: VideoSourceScope,
  excludedPhotoIds: ReadonlySet<PhotoId> = new Set(),
): Photo[] {
  const eligible = photos.filter((photo) => {
    if (excludedPhotoIds.has(photo.id)) {
      return false;
    }

    switch (scope.kind) {
      case 'all':
        return true;
      case 'collection':
        return photo.collectionId === scope.collectionId;
      case 'year': {
        if (scope.collectionId && photo.collectionId !== scope.collectionId) {
          return false;
        }
        const yearStr = String(scope.year).padStart(4, '0');
        return photo.assignedLocalDate.startsWith(`${yearStr}-`);
      }
      case 'month': {
        if (scope.collectionId && photo.collectionId !== scope.collectionId) {
          return false;
        }
        const yearStr = String(scope.year).padStart(4, '0');
        const monthStr = String(scope.month).padStart(2, '0');
        return photo.assignedLocalDate.startsWith(`${yearStr}-${monthStr}-`);
      }
      case 'dateRange': {
        if (scope.collectionId && photo.collectionId !== scope.collectionId) {
          return false;
        }
        return (
          photo.assignedLocalDate >= scope.startDate &&
          photo.assignedLocalDate <= scope.endDate
        );
      }
    }
  });

  return sortPhotosChronologically(eligible);
}

export interface HighlightSelectionOptions {
  readonly targetCount: number;
  readonly minBurstGapMs?: number;
}

function getPhotoTimestampMs(photo: Photo): number {
  const iso = photo.capturedAtUtc ?? photo.createdAt;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Deterministic, explainable heuristic highlight selection:
 * 1. Filters out near-duplicate burst photos within `minBurstGapMs` (default 5 minutes).
 * 2. Spreads selections evenly across the chronological timeline for temporal diversity.
 * 3. Returns the final selection in chronological order.
 */
export function selectHighlightPhotos(
  photos: readonly Photo[],
  options: HighlightSelectionOptions,
): Photo[] {
  const targetCount = Math.max(0, Math.floor(options.targetCount));
  if (targetCount === 0 || photos.length === 0) {
    return [];
  }

  const minBurstGapMs = options.minBurstGapMs ?? 5 * 60 * 1000;
  const ordered = sortPhotosChronologically(photos);

  const deduped: Photo[] = [];
  let lastTimestampMs = -Infinity;

  for (const photo of ordered) {
    const ts = getPhotoTimestampMs(photo);
    if (ts - lastTimestampMs >= minBurstGapMs || deduped.length === 0) {
      deduped.push(photo);
      lastTimestampMs = ts;
    }
  }

  if (deduped.length <= targetCount) {
    return deduped;
  }

  const selected: Photo[] = [];
  const step = (deduped.length - 1) / Math.max(1, targetCount - 1);
  const usedIndices = new Set<number>();

  for (let i = 0; i < targetCount; i++) {
    const idx = targetCount === 1 ? 0 : Math.round(i * step);
    if (!usedIndices.has(idx)) {
      const candidate = deduped[idx];
      if (candidate) {
        selected.push(candidate);
        usedIndices.add(idx);
      }
    }
  }

  return sortPhotosChronologically(selected);
}
