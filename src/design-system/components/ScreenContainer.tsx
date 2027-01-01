import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedBackdrop } from './AnimatedBackdrop';
import { useThemeTokens } from '../hooks/useThemeTokens';

interface ScreenContainerProps {
  children: ReactNode;
}

export function ScreenContainer({ children }: ScreenContainerProps) {
  const { colors, space, preferences } = useThemeTokens();
  const image = preferences?.backgroundImage;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {image ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={{ uri: new File(Paths.document, 'background', image).uri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {/* Tint keeps text readable over any picture. */}
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: 0.75 }]}
          />
        </View>
      ) : null}
      <AnimatedBackdrop kind={preferences?.backgroundStyle ?? 'glow'} color={colors.accent} />
      <View
        style={[
          styles.content,
          { width: '100%', maxWidth: 700, alignSelf: 'center' },
          { paddingHorizontal: space[4], paddingVertical: space[4] },
        ]}
      >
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
});
