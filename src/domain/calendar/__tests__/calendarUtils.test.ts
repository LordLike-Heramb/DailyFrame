import type { Photo } from '@/domain/entities/Photo';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import {
  getDaysInMonth,
  getMonthGrid,
  groupPhotosByLocalDate,
  isLeapYear,
  stepMonth,
} from '../calendarUtils';

function makePhoto(id: string, assignedLocalDate: string): Photo {
  return {
    id: asPhotoId(id),
    collectionId: asCollectionId('c1'),
    originalAssetId: asMediaAssetId('a1'),
    assignedLocalDate: parseLocalDate(assignedLocalDate),
    capturedAtUtc: '2026-01-01T00:00:00.000Z',
    captureTimezoneOffsetMinutes: null,
    importSource: 'gallery',
    width: 100,
    height: 100,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('calendarUtils', () => {
  it('handles month lengths and leap years accurately', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);

    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(getDaysInMonth(2026, 4)).toBe(30);
    expect(getDaysInMonth(2026, 12)).toBe(31);
  });

  it('navigates months across year boundaries', () => {
    expect(stepMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(stepMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });

  it('builds a 7-column month grid and groups multiple photos by assignedLocalDate', () => {
    const grid = getMonthGrid(2026, 2);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((c) => c.date !== null)).toHaveLength(28);

    const grouped = groupPhotosByLocalDate([
      makePhoto('p1', '2026-02-10'),
      makePhoto('p2', '2026-02-10'),
      makePhoto('p3', '2026-02-11'),
    ]);
    expect(grouped.get(parseLocalDate('2026-02-10'))).toHaveLength(2);
    expect(grouped.get(parseLocalDate('2026-02-11'))).toHaveLength(1);
  });
});
