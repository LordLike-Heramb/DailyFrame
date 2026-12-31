import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { sortPhotosChronologically, type Photo } from '../Photo';

function makePhoto(overrides: Partial<Photo> & { id: string }): Photo {
  return {
    collectionId: asCollectionId('col-1'),
    originalAssetId: asMediaAssetId('asset-1'),
    assignedLocalDate: parseLocalDate('2026-06-15'),
    capturedAtUtc: null,
    captureTimezoneOffsetMinutes: null,
    importSource: 'gallery',
    width: 1000,
    height: 800,
    createdAt: '2026-06-15T12:00:00.000Z',
    updatedAt: '2026-06-15T12:00:00.000Z',
    ...overrides,
    id: asPhotoId(overrides.id),
  };
}

describe('sortPhotosChronologically', () => {
  it('sorts multiple photos on the same day by capturedAtUtc, then createdAt, then id', () => {
    const p1 = makePhoto({ id: asPhotoId('b'), capturedAtUtc: '2026-06-15T09:00:00.000Z' });
    const p2 = makePhoto({ id: asPhotoId('a'), capturedAtUtc: '2026-06-15T09:00:00.000Z' });
    const p3 = makePhoto({ id: asPhotoId('c'), capturedAtUtc: '2026-06-15T08:00:00.000Z' });
    const p4 = makePhoto({
      id: asPhotoId('d'),
      capturedAtUtc: null,
      createdAt: '2026-06-15T08:30:00.000Z',
    });

    const sorted = sortPhotosChronologically([p1, p2, p3, p4]);
    expect(sorted.map((p) => p.id)).toEqual(['c', 'd', 'a', 'b']);
  });
});
