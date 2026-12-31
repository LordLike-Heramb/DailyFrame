import { StyleSheet, Text, View } from 'react-native';

import { useThemeTokens } from '../hooks/useThemeTokens';

interface PlaceholderStateProps {
  title: string;
  description: string;
  badge?: string;
}

export function PlaceholderState({ title, description, badge }: PlaceholderStateProps) {
  const { colors, radius, space, typography } = useThemeTokens();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.card,
          padding: space[6],
          gap: space[3],
        },
      ]}
    >
      {badge ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.surfaceMuted,
              borderRadius: radius.pill,
              paddingHorizontal: space[3],
              paddingVertical: space[1],
            },
          ]}
        >
          <Text style={[typography.caption, { color: colors.textSecondary }]}>{badge}</Text>
        </View>
      ) : null}
      <Text style={[typography.heading2, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[typography.body, { color: colors.textSecondary }]}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  badge: {
    alignSelf: 'flex-start',
  },
});
