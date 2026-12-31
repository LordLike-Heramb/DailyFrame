import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import {
  getDaysInMonth,
  getMonthGrid,
  groupPhotosByLocalDate,
  stepMonth,
} from '@/domain/calendar/calendarUtils';
import {
  computeCollectionStatistics,
  countPhotosInMonth,
  countPhotosInYear,
} from '@/domain/calendar/statistics';
import type { Collection } from '@/domain/entities/Collection';
import type { Photo } from '@/domain/entities/Photo';
import { todayInTimezone, type LocalDate } from '@/domain/value-objects/LocalDate';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export default function CalendarScreen() {
  const router = useRouter();
  const { colors, radius, space, touchTarget, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo, photoStorage } = usePersistence();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [assetUris, setAssetUris] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const hasLoadedOnceRef = useRef(false);
  const selectedCollectionIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedCollectionIdRef.current = selectedCollection?.id ?? null;
  }, [selectedCollection]);

  const [viewMode, setViewMode] = useState<'month' | 'year'>('month');
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null);

  const loadCalendarData = useCallback(async () => {
    if (!isReady) return;
    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    }
    try {
      const list = await collectionRepo.listActive();
      setCollections(list);
      const currentId = selectedCollectionIdRef.current;
      const active =
        (currentId ? list.find((c) => c.id === currentId) : undefined) ?? list[0] ?? null;
      setSelectedCollection(active);

      if (!active) {
        setPhotos([]);
        setAssetUris({});
        return;
      }

      const colPhotos = await photoRepo.listByCollection(active.id);
      setPhotos(colPhotos);

      const uriMap: Record<string, string> = {};
      for (const p of colPhotos) {
        if (!uriMap[p.originalAssetId]) {
          const asset = await photoRepo.findMediaAssetById(p.originalAssetId);
          if (asset) {
            uriMap[p.originalAssetId] = photoStorage.resolveRelativePath(asset.relativePath);
          }
        }
      }
      setAssetUris(uriMap);

      const today = todayInTimezone(active.timezoneId);
      setSelectedDate((prev) => prev ?? today);
    } finally {
      hasLoadedOnceRef.current = true;
      setLoading(false);
    }
  }, [collectionRepo, isReady, photoRepo, photoStorage]);

  useFocusEffect(
    useCallback(() => {
      void loadCalendarData();
    }, [loadCalendarData]),
  );

  const timezoneId = selectedCollection?.timezoneId ?? 'UTC';
  const today = useMemo(() => todayInTimezone(timezoneId), [timezoneId]);
  const grouped = useMemo(() => groupPhotosByLocalDate(photos), [photos]);
  const stats = useMemo(
    () => computeCollectionStatistics(photos, timezoneId),
    [photos, timezoneId],
  );
  const monthGrid = useMemo(() => getMonthGrid(year, month), [year, month]);
  const monthCount = useMemo(() => countPhotosInMonth(photos, year, month), [photos, year, month]);
  const yearCount = useMemo(() => countPhotosInYear(photos, year), [photos, year]);

  const selectedDayPhotos = selectedDate ? (grouped.get(selectedDate) ?? []) : [];
  const isSelectedFuture = selectedDate ? selectedDate > today : false;

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[3] }]}>
        <View style={styles.headerRow}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Calendar</Text>
          <View
            style={[
              styles.modeToggle,
              { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill },
            ]}
          >
            {(['month', 'year'] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setViewMode(mode)}
                  style={[
                    styles.modeBtn,
                    {
                      backgroundColor: active ? colors.accent : 'transparent',
                      borderRadius: radius.pill,
                      paddingHorizontal: space[3],
                      paddingVertical: space[1],
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      { color: active ? colors.accentContrast : colors.textPrimary },
                    ]}
                  >
                    {mode === 'month' ? 'Month' : 'Year'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {!isReady || loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : !selectedCollection ? (
          <PlaceholderState
            badge="Empty"
            title="No collections yet"
            description="Create a collection in the Collections tab to browse your calendar."
          />
        ) : (
          <ScrollView contentContainerStyle={{ gap: space[4], paddingBottom: space[8] }}>
            {collections.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: space[2] }}
              >
                {collections.map((c) => {
                  const active = c.id === selectedCollection.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        setSelectedCollection(c);
                        setSelectedDate(todayInTimezone(c.timezoneId));
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.accent : colors.surfaceMuted,
                          borderRadius: radius.pill,
                          paddingHorizontal: space[3],
                          paddingVertical: space[1],
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          { color: active ? colors.accentContrast : colors.textPrimary },
                        ]}
                      >
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <View
              style={[
                styles.statsRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.card,
                  padding: space[3],
                },
              ]}
            >
              <View style={styles.statItem}>
                <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                  {stats.totalPhotos}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>Photos</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                  {stats.totalDocumentedDays}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>Days</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[typography.heading3, { color: colors.accent }]}>
                  {stats.currentStreak}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>Streak</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                  {stats.longestStreak}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>Best</Text>
              </View>
            </View>

            {viewMode === 'month' ? (
              <>
                <View style={styles.navRow}>
                  <Pressable
                    onPress={() => {
                      const prev = stepMonth(year, month, -1);
                      setYear(prev.year);
                      setMonth(prev.month);
                    }}
                    style={[styles.navBtn, { minHeight: touchTarget.min }]}
                  >
                    <Text style={[typography.button, { color: colors.accent }]}>Prev</Text>
                  </Pressable>
                  <Text style={[typography.heading2, { color: colors.textPrimary }]}>
                    {MONTHS[month - 1]} {year} ({monthCount})
                  </Text>
                  <Pressable
                    onPress={() => {
                      const next = stepMonth(year, month, 1);
                      setYear(next.year);
                      setMonth(next.month);
                    }}
                    style={[styles.navBtn, { minHeight: touchTarget.min }]}
                  >
                    <Text style={[typography.button, { color: colors.accent }]}>Next</Text>
                  </Pressable>
                </View>

                <View style={styles.weekHeader}>
                  {WEEKDAYS.map((w) => (
                    <Text
                      key={w}
                      style={[
                        typography.caption,
                        styles.weekLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {w}
                    </Text>
                  ))}
                </View>

                <View style={styles.grid}>
                  {monthGrid.map((cell, idx) => {
                    if (!cell.date || cell.dayOfMonth === null) {
                      return <View key={`empty-${idx}`} style={styles.dayCell} />;
                    }
                    const dayPhotos = grouped.get(cell.date) ?? [];
                    const firstPhoto = dayPhotos[0];
                    const thumbUri = firstPhoto ? assetUris[firstPhoto.originalAssetId] : undefined;
                    const isToday = cell.date === today;
                    const isSelected = cell.date === selectedDate;
                    const isFuture = cell.date > today;

                    return (
                      <Pressable
                        key={cell.date}
                        onPress={() => setSelectedDate(cell.date)}
                        style={[
                          styles.dayCell,
                          {
                            borderRadius: radius.control,
                            borderColor: isSelected
                              ? colors.accent
                              : isToday
                                ? colors.textSecondary
                                : 'transparent',
                            borderWidth: isSelected || isToday ? 1.5 : 0,
                            backgroundColor: thumbUri ? colors.surfaceMuted : colors.surface,
                            opacity: isFuture ? 0.45 : 1,
                          },
                        ]}
                      >
                        {thumbUri ? (
                          <Image
                            source={{ uri: thumbUri }}
                            style={[styles.dayThumb, { borderRadius: radius.control }]}
                            contentFit="cover"
                          />
                        ) : null}
                        <Text
                          style={[
                            typography.caption,
                            {
                              color: thumbUri ? '#FFFFFF' : colors.textPrimary,
                              fontWeight: isToday ? '700' : '500',
                            },
                          ]}
                        >
                          {cell.dayOfMonth}
                        </Text>
                        {dayPhotos.length > 1 ? (
                          <View
                            style={[
                              styles.countBadge,
                              { backgroundColor: colors.accent, borderRadius: radius.pill },
                            ]}
                          >
                            <Text
                              style={[
                                typography.caption,
                                { color: colors.accentContrast, fontSize: 10 },
                              ]}
                            >
                              {dayPhotos.length}
                            </Text>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>

                {selectedDate ? (
                  <View style={{ gap: space[2] }}>
                    <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                      {selectedDate} {isSelectedFuture ? '(Upcoming · Read-only)' : ''}
                    </Text>
                    {selectedDayPhotos.length === 0 ? (
                      <PlaceholderState
                        badge={isSelectedFuture ? 'Upcoming' : 'No photos'}
                        title={isSelectedFuture ? 'Future date' : 'Nothing documented'}
                        description={
                          isSelectedFuture
                            ? 'Upcoming dates are read-only and cannot accept photographs.'
                            : 'No photographs are assigned to this date.'
                        }
                      />
                    ) : (
                      <View style={[styles.dayPhotosRow, { gap: space[2] }]}>
                        {selectedDayPhotos.map((p) => (
                          <Pressable
                            key={p.id}
                            onPress={() => router.push(`/photos/${p.id}`)}
                            style={[styles.selectedPhotoThumb, { borderRadius: radius.control }]}
                          >
                            <Image
                              source={{ uri: assetUris[p.originalAssetId] }}
                              style={styles.full}
                              contentFit="cover"
                            />
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <View style={styles.navRow}>
                  <Pressable onPress={() => setYear((y) => y - 1)} style={styles.navBtn}>
                    <Text style={[typography.button, { color: colors.accent }]}>Prev</Text>
                  </Pressable>
                  <Text style={[typography.heading2, { color: colors.textPrimary }]}>
                    {year} ({yearCount} photos)
                  </Text>
                  <Pressable onPress={() => setYear((y) => y + 1)} style={styles.navBtn}>
                    <Text style={[typography.button, { color: colors.accent }]}>Next</Text>
                  </Pressable>
                </View>

                <View style={[styles.yearGrid, { gap: space[3] }]}>
                  {MONTHS.map((label, idx) => {
                    const m = idx + 1;
                    const count = countPhotosInMonth(photos, year, m);
                    const days = getDaysInMonth(year, m);
                    return (
                      <Pressable
                        key={label}
                        onPress={() => {
                          setMonth(m);
                          setViewMode('month');
                        }}
                        style={[
                          styles.yearCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            borderRadius: radius.card,
                            padding: space[3],
                            gap: space[1],
                          },
                        ]}
                      >
                        <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                          {label}
                        </Text>
                        <Text style={[typography.caption, { color: colors.textSecondary }]}>
                          {count} {count === 1 ? 'photo' : 'photos'} · {days}d
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modeToggle: { flexDirection: 'row', padding: 2 },
  modeBtn: {},
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  chip: {},
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', borderWidth: 1 },
  statItem: { alignItems: 'center' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navBtn: { paddingHorizontal: 8, justifyContent: 'center' },
  weekHeader: { flexDirection: 'row' },
  weekLabel: { width: '14.28%', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  dayThumb: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  countBadge: { position: 'absolute', bottom: 2, right: 2, paddingHorizontal: 4 },
  dayPhotosRow: { flexDirection: 'row', flexWrap: 'wrap' },
  selectedPhotoThumb: { width: 88, height: 88, overflow: 'hidden' },
  full: { width: '100%', height: '100%' },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  yearCard: { width: '31%', borderWidth: 1 },
});
