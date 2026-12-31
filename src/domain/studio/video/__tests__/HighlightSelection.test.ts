import type { Photo } from '@/domain/entities/Photo';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { selectHighlightPhotos } from '../VideoSelectionEngine';

function makePhoto(id: string, date: string, capturedAtUtc: string): Photo {
  return {
    id: asPhotoId(id),
    collectionId: asCollectionId('c1'),
    originalAssetId: asMediaAssetId(`asset-${id}`),
    assignedLocalDate: parseLocalDate(date),
    capturedAtUtc,
    captureTimezoneOffsetMinutes: 0,
    importSource: 'gallery',
    width: 1080,
    height: 1920,
    createdAt: capturedAtUtc,
    updatedAt: capturedAtUtc,
  };
}

describe('selectHighlightPhotos', () => {
  it('avoids near-duplicate burst photos within minBurstGapMs', () => {
    const photos = [
      makePhoto('p1', '2026-01-01', '2026-01-01T10:00:00.000Z'),
      makePhoto('p2', '2026-01-01', '2026-01-01T10:00:30.000Z'), // 30s later (burst)
      makePhoto('p3', '2026-01-01', '2026-01-01T10:10:00.000Z'), // 10m later
    ];

    const result = selectHighlightPhotos(photos, { targetCount: 3 });
    expect(result.map((p) => p.id)).toEqual(['p1', 'p3']);
  });

  it('spreads selections across the timeline for temporal diversity', () => {
    const photos = [
      makePhoto('p1', '2026-01-01', '2026-01-01T10:00:00.000Z'),
      makePhoto('p2', '2026-01-05', '2026-01-05T10:00:00.000Z'),
      makePhoto('p3', '2026-01-10', '2026-01-10T10:00:00.000Z'),
      makePhoto('p4', '2026-01-15', '2026-01-15T10:00:00.000Z'),
      makePhoto('p5', '2026-01-20', '2026-01-20T10:00:00.000Z'),
    ];

    const result = selectHighlightPhotos(photos, { targetCount: 3 });
    expect(result.map((p) => p.id)).toEqual(['p1', 'p3', 'p5']);
  });

  it('returns empty array when targetCount is 0 or photos is empty', () => {
    expect(selectHighlightPhotos([], { targetCount: 5 })).toEqual([]);
    expect(
      selectHighlightPhotos([makePhoto('p1', '2026-01-01', '2026-01-01T10:00:00.000Z')], {
        targetCount: 0,
      }),
    ).toEqual([]);
  });
});
