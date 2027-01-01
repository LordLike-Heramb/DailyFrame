import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { formatLocalDate, getMonthGrid, stepMonth } from '@/domain/calendar/calendarUtils';
import type { LocalDate } from '@/domain/value-objects/LocalDate';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface Props {
  /** First photo URI for each documented date. */
  readonly covers: ReadonlyMap<string, string>;
  readonly today: LocalDate;
  readonly counts?: ReadonlyMap<string, number>;
  readonly selectedDate?: LocalDate;
  /** Which days can be tapped. Defaults to today and earlier. */
  readonly isEnabled?: (date: LocalDate) => boolean;
  readonly isMarked?: (date: LocalDate) => boolean;
  readonly monthOnly?: boolean;
  readonly onSelectDate: (date: LocalDate) => void;
}

export function PhotoCalendar({
  covers,
  today,
  counts,
  selectedDate,
  onSelectDate,
  isEnabled,
  isMarked,
  monthOnly,
}: Props) {
  const { colors, radius, typography } = useThemeTokens();
  const [view, setView] = useState<'month' | 'year'>('month');
  const [shown, setShown] = useState(() => ({
    year: Number((selectedDate ?? today).slice(0, 4)),
    month: Number((selectedDate ?? today).slice(5, 7)),
  }));

  const step = (delta: number) =>
    setShown((s) =>
      view === 'month' ? stepMonth(s.year, s.month, delta) : { ...s, year: s.year + delta },
    );

  const label = (text: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.control}>
      <Text style={[typography.button, { color: colors.accent }]}>{text}</Text>
    </Pressable>
  );

  const grid = (month: number, mini: boolean) => (
    <View style={styles.grid}>
      {getMonthGrid(shown.year, month).map((cell, index) => {
        const { date } = cell;
        if (!date) return <View key={index} style={styles.cell} />;
        const uri = covers.get(date);
        const enabled = isEnabled ? isEnabled(date) : date <= today;
        const tile = (
          <View
            style={[
              styles.tile,
              {
                backgroundColor: isMarked?.(date) ? colors.accent : colors.surfaceMuted,
                borderRadius: mini ? 2 : radius.control / 2,
                borderColor:
                  date === selectedDate || date === today ? colors.accent : 'transparent',
                borderWidth: mini ? 1 : 2,
                opacity: enabled ? 1 : 0.35,
              },
            ]}
          >
            {uri ? (
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : null}
            {mini ? null : (
              <Text
                style={[
                  typography.caption,
                  styles.day,
                  uri ? styles.dayOnPhoto : { color: colors.textSecondary },
                ]}
              >
                {cell.dayOfMonth}
                {(counts?.get(date) ?? 0) > 1 ? ` ·${counts?.get(date)}` : ''}
              </Text>
            )}
          </View>
        );
        return mini ? (
          <View key={date} style={styles.cell}>
            {tile}
          </View>
        ) : (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={`${date}${uri ? ', has photos' : ''}`}
            disabled={!enabled}
            onPress={() => onSelectDate(date)}
            style={styles.cell}
          >
            {tile}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {label('‹', () => step(-1))}
        <Text style={[typography.heading3, { color: colors.textPrimary }]}>
          {view === 'month' ? `${MONTHS[shown.month - 1]} ${shown.year}` : shown.year}
        </Text>
        {label('›', () => step(1))}
        {monthOnly
          ? null
          : label(view === 'month' ? 'Year' : 'Month', () =>
              setView(view === 'month' ? 'year' : 'month'),
            )}
      </View>

      {view === 'month' ? (
        <>
          <View style={styles.grid}>
            {WEEKDAYS.map((day, i) => (
              <Text
                key={i}
                style={[typography.caption, styles.weekday, { color: colors.textSecondary }]}
              >
                {day}
              </Text>
            ))}
          </View>
          {grid(shown.month, false)}
        </>
      ) : (
        <View style={styles.year}>
          {MONTHS.map((name, i) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Open ${name} ${shown.year}`}
              style={styles.miniMonth}
              onPress={() => {
                const first = formatLocalDate(shown.year, i + 1, 1);
                // A future month can be viewed but not selected.
                if (isEnabled ? isEnabled(first) : first <= today) onSelectDate(first);
                setShown((s) => ({ ...s, month: i + 1 }));
                setView('month');
              }}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>{name}</Text>
              {grid(i + 1, true)}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  control: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 1 },
  tile: { flex: 1, overflow: 'hidden' },
  day: { position: 'absolute', left: 4, top: 2 },
  dayOnPhoto: { color: '#fff', textShadowColor: '#000', textShadowRadius: 4 },
  weekday: { width: `${100 / 7}%`, textAlign: 'center' },
  year: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  miniMonth: { width: '31.5%', gap: 4 },
});
