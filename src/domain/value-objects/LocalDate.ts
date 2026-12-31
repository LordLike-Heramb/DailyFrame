import { PersistenceError } from '../errors/PersistenceError';

export type LocalDate = string & { readonly __brand: 'LocalDate' };

const LOCAL_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseLocalDate(value: string): LocalDate {
  const match = LOCAL_DATE_REGEX.exec(value);
  if (!match) {
    throw new PersistenceError('VALIDATION_ERROR', `Invalid LocalDate format: ${value}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new PersistenceError('VALIDATION_ERROR', `Invalid calendar date: ${value}`);
  }

  return value as LocalDate;
}

export function todayInTimezone(timezoneId: string, now: Date = new Date()): LocalDate {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezoneId,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return parseLocalDate(formatter.format(now));
}

export function isFutureLocalDate(
  date: LocalDate,
  timezoneId: string,
  now: Date = new Date(),
): boolean {
  const today = todayInTimezone(timezoneId, now);
  return date > today;
}

export function assertNotFutureLocalDate(
  date: LocalDate,
  timezoneId: string,
  now: Date = new Date(),
): void {
  if (isFutureLocalDate(date, timezoneId, now)) {
    throw new PersistenceError(
      'FUTURE_DATE_ERROR',
      `Assigned date ${date} cannot be in the future for timezone ${timezoneId}`,
    );
  }
}
