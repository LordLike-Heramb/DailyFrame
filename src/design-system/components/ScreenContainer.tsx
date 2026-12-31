import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemeTokens } from '../hooks/useThemeTokens';

interface ScreenContainerProps {
  children: ReactNode;
}

export function ScreenContainer({ children }: ScreenContainerProps) {
  const { colors, space, preferences, isDark } = useThemeTokens();
  const showAmbient = preferences?.ambientBlurEnabled ?? true;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {showAmbient ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View
            style={[
              styles.glowOrbTop,
              {
                backgroundColor: colors.accent,
                opacity: isDark ? 0.1 : 0.12,
              },
            ]}
          />
          <View
            style={[
              styles.glowOrbBottom,
              {
                backgroundColor: colors.accent,
                opacity: isDark ? 0.07 : 0.08,
              },
            ]}
          />
        </View>
      ) : null}
      <View style={[styles.content, { paddingHorizontal: space[4], paddingVertical: space[4] }]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  glowOrbTop: {
    position: 'absolute',
    top: -110,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  glowOrbBottom: {
    position: 'absolute',
    bottom: -120,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
});
