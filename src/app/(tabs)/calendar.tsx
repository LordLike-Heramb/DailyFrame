import { useFocusEffect } from 'expo-router';
import { Heatmap } from '@/design-system/components/Heatmap';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import {
  computeCollectionStatistics,
  type CollectionStatistics,
} from '@/domain/calendar/statistics';

type Row = CollectionStatistics & {
  id: string;
  name: string;
  months: [string, number][];
  dates: string[];
};

/** Photo counts for the last six months, oldest first. */
function lastSixMonths(dates: readonly string[]): [string, number][] {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
    return [key.slice(5), dates.filter((d) => d.startsWith(key)).length];
  });
}

export default function StatsScreen() {
  const { colors, radius, space, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo } = usePersistence();
  const [rows, setRows] = useState<Row[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!isReady) return;
      void (async () => {
        const list = await collectionRepo.listActive();
        setRows(
          await Promise.all(
            list.map(async (c) => {
              const photos = await photoRepo.listByCollection(c.id);
              return {
                id: c.id,
                name: c.name,
                dates: photos.map((p) => p.assignedLocalDate),
                months: lastSixMonths(photos.map((p) => p.assignedLocalDate)),
                ...computeCollectionStatistics(photos, c.timezoneId),
              };
            }),
          ),
        );
      })();
    }, [isReady, collectionRepo, photoRepo]),
  );

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ gap: space[4], paddingBottom: space[8] }}>
        <Text style={[typography.display, { color: colors.textPrimary }]}>Stats</Text>
        {rows.length === 0 ? (
          <PlaceholderState
            badge="Empty"
            title="Nothing to count yet"
            description="Create a collection and add a photo."
          />
        ) : null}
        {rows.map((row) => (
          <View
            key={row.id}
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            }}
          >
            <Text style={[typography.heading3, { color: colors.textPrimary }]}>{row.name}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {(
                [
                  ['Photos', row.totalPhotos],
                  ['Days', row.totalDocumentedDays],
                  ['Streak', row.currentStreak],
                  ['Best', row.longestStreak],
                ] as const
              ).map(([name, value]) => (
                <View key={name} style={{ alignItems: 'center' }}>
                  <Text style={[typography.heading2, { color: colors.accent }]}>{value}</Text>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>{name}</Text>
                </View>
              ))}
            </View>
            <Heatmap dates={row.dates} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
              {row.months.map(([month, count]) => (
                <View
                  key={month}
                  accessibilityLabel={`Month ${month}: ${count} photos`}
                  style={{ flex: 1, alignItems: 'center' }}
                >
                  <View
                    style={{
                      alignSelf: 'stretch',
                      height: 4 + (56 * count) / Math.max(1, ...row.months.map((m) => m[1])),
                      backgroundColor: colors.accent,
                      borderRadius: 4,
                    }}
                  />
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>{month}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}
