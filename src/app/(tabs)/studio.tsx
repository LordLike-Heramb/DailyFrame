import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

export default function StudioScreen() {
  const router = useRouter();
  const { colors, radius, space, typography } = useThemeTokens();

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[6] }]}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Studio</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Non-destructive photo editing and local collages.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            },
          ]}
        >
          <Text style={[typography.heading1, { color: colors.textPrimary }]}>Collage Maker</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Combine multiple photos into a custom grid with borders, spacing, and local export.
          </Text>
          <Pressable
            onPress={() => router.push('/studio/collage')}
            style={[
              styles.button,
              {
                backgroundColor: colors.accent,
                borderRadius: radius.control,
              },
            ]}
          >
            <Text style={[typography.button, { color: '#FFFFFF' }]}>Create Collage</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            },
          ]}
        >
          <Text style={[typography.heading1, { color: colors.textPrimary }]}>Memory Video</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Turn your dated photos into a chronological or highlight memory video locally.
          </Text>
          <Pressable
            onPress={() => router.push('/studio/video')}
            style={[
              styles.button,
              {
                backgroundColor: colors.accent,
                borderRadius: radius.control,
              },
            ]}
          >
            <Text style={[typography.button, { color: '#FFFFFF' }]}>Create Video</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  card: {
    borderWidth: 1,
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});

