import type { Photo } from '@/domain/entities/Photo';
import { parseLocalDate, type LocalDate } from '@/domain/value-objects/LocalDate';

export interface CalendarDayCell {
  readonly date: LocalDate | null;
  readonly dayOfMonth: number | null;
}

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function formatLocalDate(year: number, month: number, day: number): LocalDate {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return parseLocalDate(`${year}-${mm}-${dd}`);
}

export function stepMonth(
  year: number,
  month: number,
  delta: number,
): { readonly year: number; readonly month: number } {
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function getMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = getDaysInMonth(year, month);
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push({ date: null, dayOfMonth: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      date: formatLocalDate(year, month, day),
      dayOfMonth: day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayOfMonth: null });
  }

  return cells;
}

export function groupPhotosByLocalDate(photos: readonly Photo[]): Map<LocalDate, Photo[]> {
  const grouped = new Map<LocalDate, Photo[]>();
  for (const photo of photos) {
    const existing = grouped.get(photo.assignedLocalDate) ?? [];
    existing.push(photo);
    grouped.set(photo.assignedLocalDate, existing);
  }
  return grouped;
}
