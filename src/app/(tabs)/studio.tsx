import { StyleSheet, Text, View } from 'react-native';

import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

export default function StudioScreen() {
  const { colors, space, typography } = useThemeTokens();

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[6] }]}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Studio</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Non-destructive collages and local memory videos.
          </Text>
        </View>
        <PlaceholderState
          badge="Foundation"
          title="Creative tools pending"
          description="Skia collage editing and native Media3/AVFoundation video export will be added after core data integrity."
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
