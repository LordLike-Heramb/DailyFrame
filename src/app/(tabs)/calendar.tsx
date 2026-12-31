import { StyleSheet, Text, View } from 'react-native';

import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

export default function CalendarScreen() {
  const { colors, space, typography } = useThemeTokens();

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[6] }]}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Calendar</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Browse assigned dates in your collection timezone.
          </Text>
        </View>
        <PlaceholderState
          badge="Foundation"
          title="Calendar view pending"
          description="Month grid, day detail, and date-only timezone policies are scheduled for the core product milestone."
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
