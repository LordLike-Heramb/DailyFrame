import { View } from 'react-native';

import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

const WEEKS = 16;

/** One square per day for recent weeks; columns are weeks, Sunday at the top. */
export function Heatmap({ dates }: { dates: readonly string[] }) {
  const { colors } = useThemeTokens();
  const documented = new Set(dates);
  const today = new Date();
  const first = new Date(today);
  first.setDate(today.getDate() - today.getDay() - (WEEKS - 1) * 7);

  const day = (offset: number) => {
    const d = new Date(first);
    d.setDate(first.getDate() + offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { key, future: d > today };
  };

  return (
    <View
      accessibilityLabel={`Activity for the last ${WEEKS} weeks`}
      style={{ flexDirection: 'row', gap: 3 }}
    >
      {Array.from({ length: WEEKS }, (_, week) => (
        <View key={week} style={{ flex: 1, gap: 3 }}>
          {Array.from({ length: 7 }, (_, i) => {
            const { key, future } = day(week * 7 + i);
            return (
              <View
                key={key}
                style={{
                  aspectRatio: 1,
                  borderRadius: 3,
                  backgroundColor: documented.has(key) ? colors.accent : colors.surfaceMuted,
                  opacity: future ? 0 : 1,
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
