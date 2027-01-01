import { isDateInCollection, periodRange } from '../collectionDates';

const base = { startDate: null, endDate: null, createdAt: '2027-01-01T00:00:00.000Z' };

it('fixes monthly ranges, including leap February', () => {
  expect(periodRange('monthly', 2028, 2)).toEqual({
    startDate: '2028-02-01',
    endDate: '2028-02-29',
  });
});

it('derives a legacy yearly range and honours hand-picked dates', () => {
  expect(isDateInCollection({ ...base, collectionType: 'yearly' }, '2028-01-01')).toBe(false);
  const picked = { ...base, collectionType: 'custom' as const, selectedDates: ['2027-01-03'] };
  expect(isDateInCollection(picked, '2027-01-03')).toBe(true);
  expect(isDateInCollection(picked, '2027-01-04')).toBe(false);
});
