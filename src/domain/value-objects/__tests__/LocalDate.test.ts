import { PersistenceError } from '@/domain/errors/PersistenceError';

import {
  assertNotFutureLocalDate,
  isFutureLocalDate,
  parseLocalDate,
  todayInTimezone,
} from '../LocalDate';

describe('LocalDate', () => {
  it('parses valid YYYY-MM-DD dates including leap days', () => {
    expect(parseLocalDate('2024-02-29')).toBe('2024-02-29');
    expect(parseLocalDate('2026-12-31')).toBe('2026-12-31');
  });

  it('rejects invalid formats and impossible calendar dates', () => {
    expect(() => parseLocalDate('2026/12/31')).toThrow(PersistenceError);
    expect(() => parseLocalDate('2026-02-29')).toThrow(PersistenceError);
    expect(() => parseLocalDate('2026-13-01')).toThrow(PersistenceError);
  });

  it('computes todayInTimezone and rejects future dates', () => {
    const fixedNow = new Date('2026-06-15T23:30:00.000Z');
    // In UTC it is 2026-06-15; in Asia/Tokyo (+9) it is 2026-06-16
    expect(todayInTimezone('UTC', fixedNow)).toBe('2026-06-15');
    expect(todayInTimezone('Asia/Tokyo', fixedNow)).toBe('2026-06-16');

    expect(isFutureLocalDate(parseLocalDate('2026-06-16'), 'UTC', fixedNow)).toBe(true);
    expect(isFutureLocalDate(parseLocalDate('2026-06-15'), 'UTC', fixedNow)).toBe(false);

    expect(() => assertNotFutureLocalDate(parseLocalDate('2026-06-16'), 'UTC', fixedNow)).toThrow(
      PersistenceError,
    );
  });
});
