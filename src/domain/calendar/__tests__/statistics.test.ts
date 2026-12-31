import type { Photo } from '@/domain/entities/Photo';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { computeCollectionStatistics, countPhotosInMonth, countPhotosInYear } from '../statistics';

function makePhoto(id: string, assignedLocalDate: string): Photo {
  return {
    id: asPhotoId(id),
    collectionId: asCollectionId('c1'),
    originalAssetId: asMediaAssetId('a1'),
    assignedLocalDate: parseLocalDate(assignedLocalDate),
    capturedAtUtc: null,
    captureTimezoneOffsetMinutes: null,
    importSource: 'gallery',
    width: 100,
    height: 100,
    createdAt: '2026-06-15T00:00:00.000Z',
    updatedAt: '2026-06-15T00:00:00.000Z',
  };
}

describe('statistics', () => {
  it('handles empty collections', () => {
    expect(computeCollectionStatistics([], 'UTC')).toEqual({
      totalPhotos: 0,
      totalDocumentedDays: 0,
      currentStreak: 0,
      longestStreak: 0,
    });
  });

  it('computes streaks, counts multiple photos per day as 1 day, and excludes future dates', () => {
    const fixedNow = new Date('2026-06-15T12:00:00.000Z');
    const photos = [
      makePhoto('p1', '2026-06-10'),
      makePhoto('p2', '2026-06-11'),
      makePhoto('p3', '2026-06-12'),
      makePhoto('p4', '2026-06-14'),
      makePhoto('p5', '2026-06-15'),
      makePhoto('p6', '2026-06-15'),
      makePhoto('p7', '2026-06-20'), // future date
    ];

    const stats = computeCollectionStatistics(photos, 'UTC', fixedNow);
    expect(stats.totalPhotos).toBe(6);
    expect(stats.totalDocumentedDays).toBe(5);
    expect(stats.currentStreak).toBe(2); // June 14-15
    expect(stats.longestStreak).toBe(3); // June 10-12

    expect(countPhotosInMonth(photos, 2026, 6)).toBe(7);
    expect(countPhotosInYear(photos, 2026)).toBe(7);
  });

  it('respects timezone boundaries for today', () => {
    const fixedNow = new Date('2026-06-15T23:30:00.000Z');
    const photos = [makePhoto('p1', '2026-06-16')];

    // In UTC, 2026-06-16 is future -> excluded; in Asia/Tokyo (+9), 2026-06-16 is today
    expect(computeCollectionStatistics(photos, 'UTC', fixedNow).totalDocumentedDays).toBe(0);
    expect(computeCollectionStatistics(photos, 'Asia/Tokyo', fixedNow).currentStreak).toBe(1);
  });
});
