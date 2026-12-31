import type { Photo } from '@/domain/entities/Photo';
import { parseLocalDate, todayInTimezone, type LocalDate } from '@/domain/value-objects/LocalDate';

export interface CollectionStatistics {
  readonly totalPhotos: number;
  readonly totalDocumentedDays: number;
  readonly currentStreak: number;
  readonly longestStreak: number;
}

function previousLocalDate(date: LocalDate): LocalDate {
  const [y, m, d] = date.split('-').map(Number);
  const prev = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) - 1));
  const yy = prev.getUTCFullYear();
  const mm = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(prev.getUTCDate()).padStart(2, '0');
  return parseLocalDate(`${yy}-${mm}-${dd}`);
}

export function computeCollectionStatistics(
  photos: readonly Photo[],
  timezoneId: string,
  now: Date = new Date(),
): CollectionStatistics {
  const today = todayInTimezone(timezoneId, now);
  const eligiblePhotos = photos.filter((p) => p.assignedLocalDate <= today);
  const documentedDaysSet = new Set<LocalDate>(eligiblePhotos.map((p) => p.assignedLocalDate));

  if (documentedDaysSet.size === 0) {
    return {
      totalPhotos: 0,
      totalDocumentedDays: 0,
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  // Current streak: consecutive days ending at today, or yesterday if today is not yet documented
  const yesterday = previousLocalDate(today);
  let currentStreak = 0;
  let cursor: LocalDate | null = documentedDaysSet.has(today)
    ? today
    : documentedDaysSet.has(yesterday)
      ? yesterday
      : null;

  while (cursor && documentedDaysSet.has(cursor)) {
    currentStreak += 1;
    cursor = previousLocalDate(cursor);
  }

  // Longest streak across all documented days <= today
  const sortedDays = Array.from(documentedDaysSet).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDay: LocalDate | null = null;

  for (const day of sortedDays) {
    if (prevDay && previousLocalDate(day) === prevDay) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevDay = day;
  }

  return {
    totalPhotos: eligiblePhotos.length,
    totalDocumentedDays: documentedDaysSet.size,
    currentStreak,
    longestStreak,
  };
}

export function countPhotosInMonth(photos: readonly Photo[], year: number, month: number): number {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return photos.filter((p) => p.assignedLocalDate.startsWith(prefix)).length;
}

export function countPhotosInYear(photos: readonly Photo[], year: number): number {
  const prefix = `${year}-`;
  return photos.filter((p) => p.assignedLocalDate.startsWith(prefix)).length;
}
