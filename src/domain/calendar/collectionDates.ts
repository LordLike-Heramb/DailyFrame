import { getDaysInMonth } from './calendarUtils';
import type { Collection } from '@/domain/entities/Collection';

type Dated = Pick<
  Collection,
  'collectionType' | 'startDate' | 'endDate' | 'selectedDates' | 'createdAt'
>;

export function periodRange(type: 'monthly' | 'yearly', year: number, month: number) {
  if (type === 'yearly') return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  return { startDate: `${prefix}-01`, endDate: `${prefix}-${getDaysInMonth(year, month)}` };
}

/** Older monthly/yearly collections have no stored range, so derive it from creation. */
export function collectionRange(c: Dated) {
  if (c.startDate || c.endDate) return { startDate: c.startDate, endDate: c.endDate };
  if (c.collectionType === 'monthly' || c.collectionType === 'yearly') {
    const year = Number(c.createdAt.slice(0, 4));
    return periodRange(c.collectionType, year, Number(c.createdAt.slice(5, 7)));
  }
  return { startDate: null, endDate: null };
}

export function isDateInCollection(c: Dated, date: string): boolean {
  if (c.selectedDates?.length) return c.selectedDates.includes(date);
  const { startDate, endDate } = collectionRange(c);
  return (!startDate || date >= startDate) && (!endDate || date <= endDate);
}

export function describeDates(c: Dated): string {
  if (c.selectedDates?.length) return `${c.selectedDates.length} chosen days`;
  const { startDate, endDate } = collectionRange(c);
  if (!startDate && !endDate) return 'Any date';
  return `${startDate ?? 'Any'} to ${endDate ?? 'any'}`;
}
