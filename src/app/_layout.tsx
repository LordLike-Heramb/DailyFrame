import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PersistenceProvider } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

export default function RootLayout() {
  const { colors, isDark } = useThemeTokens();

  return (
    <SafeAreaProvider>
      <PersistenceProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="collections/[id]" />
          <Stack.Screen name="photos/[id]" />
        </Stack>
      </PersistenceProvider>
    </SafeAreaProvider>
  );
}
