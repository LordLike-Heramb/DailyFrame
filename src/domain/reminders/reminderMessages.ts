export function getSeasonalReminderMessage(
  collectionName: string,
  date: Date = new Date(),
): { readonly title: string; readonly body: string } {
  const month = date.getMonth() + 1;
  const seasonHint =
    month >= 3 && month <= 5
      ? 'Capture a quiet moment from this spring day.'
      : month >= 6 && month <= 8
        ? 'Save a warm memory from today.'
        : month >= 9 && month <= 11
          ? 'Add today’s frame before the day slips away.'
          : 'Keep your winter journal growing with a photo from today.';

  return {
    title: `DailyFrame · ${collectionName}`,
    body: seasonHint,
  };
}
