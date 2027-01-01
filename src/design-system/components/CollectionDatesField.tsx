import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PhotoCalendar } from './PhotoCalendar';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { periodRange } from '@/domain/calendar/collectionDates';
import type { CollectionType } from '@/domain/entities/Collection';
import type { LocalDate } from '@/domain/value-objects/LocalDate';

export interface DatesValue {
  startDate: string | null;
  endDate: string | null;
  selectedDates: string[] | null;
}

interface Props {
  readonly type: CollectionType;
  readonly today: LocalDate;
  readonly onChange: (value: DatesValue) => void;
}

/** Mount with `key={type}` so switching type starts afresh. */
export function CollectionDatesField({ type, today, onChange }: Props) {
  const { colors, typography } = useThemeTokens();
  const [period, setPeriod] = useState({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  });
  const [mode, setMode] = useState<'range' | 'pick'>('range');
  const [dates, setDates] = useState<string[]>([]);

  const button = (text: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ padding: 12 }}>
      <Text style={[typography.button, { color: colors.accent }]}>{text}</Text>
    </Pressable>
  );
  const note = (text: string) => (
    <Text style={[typography.caption, { color: colors.textSecondary }]}>{text}</Text>
  );

  if (type === 'monthly' || type === 'yearly') {
    const move = (delta: number) => {
      const index = period.year * 12 + period.month - 1 + delta * (type === 'yearly' ? 12 : 1);
      const next = { year: Math.floor(index / 12), month: (index % 12) + 1 };
      setPeriod(next);
      onChange({ ...periodRange(type, next.year, next.month), selectedDates: null });
    };
    const range = periodRange(type, period.year, period.month);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {button('‹', () => move(-1))}
        {note(`${range.startDate} to ${range.endDate}`)}
        {button('›', () => move(1))}
      </View>
    );
  }
  if (type !== 'custom') return null;

  const tap = (date: LocalDate) => {
    let next: string[];
    if (mode === 'pick') {
      next = dates.includes(date) ? dates.filter((d) => d !== date) : [...dates, date].sort();
    } else {
      const first = dates.length === 1 ? dates[0]! : null;
      next = first ? [first, date].sort() : [date];
    }
    setDates(next);
    onChange(
      mode === 'pick'
        ? { startDate: null, endDate: null, selectedDates: next }
        : { startDate: next[0] ?? null, endDate: next[1] ?? null, selectedDates: null },
    );
  };
  const marked = (date: string) =>
    mode === 'range' && dates.length === 2
      ? date >= dates[0]! && date <= dates[1]!
      : dates.includes(date);

  return (
    <View>
      {button(mode === 'range' ? 'Switch to picking days' : 'Switch to start–end', () => {
        setMode(mode === 'range' ? 'pick' : 'range');
        setDates([]);
        onChange({ startDate: null, endDate: null, selectedDates: null });
      })}
      {note(mode === 'range' ? 'Tap the start day, then the end day.' : 'Tap each day.')}
      <PhotoCalendar
        covers={new Map()}
        today={today}
        isEnabled={() => true}
        isMarked={marked}
        onSelectDate={tap}
        monthOnly
      />
    </View>
  );
}
