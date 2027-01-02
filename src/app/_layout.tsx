import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PersistenceProvider } from '@/data/PersistenceProvider';
import { AppLock } from '@/design-system/components/AppLock';
import { ThemeProvider } from '@/design-system/ThemeProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

// Shows render errors on screen instead of a blank window.
export { ErrorBoundary } from 'expo-router';

function RootNavigator() {
  const { colors, isDark } = useThemeTokens();
  const router = useRouter();

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const collectionId = response.notification.request.content.data?.collectionId;
      if (typeof collectionId === 'string') {
        router.push(`/collections/${collectionId}`);
      }
    });
    return () => subscription.remove();
  }, [router]);

  return (
    <PersistenceProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="camera" />
        <Stack.Screen name="collections/[id]" />
        <Stack.Screen name="photos/[id]" />
      </Stack>
      <AppLock />
    </PersistenceProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
