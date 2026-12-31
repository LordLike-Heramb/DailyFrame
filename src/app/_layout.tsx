import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PersistenceProvider } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

export default function RootLayout() {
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
          <Stack.Screen name="camera" />
          <Stack.Screen name="collections/[id]" />
          <Stack.Screen name="photos/[id]" />
        </Stack>
      </PersistenceProvider>
    </SafeAreaProvider>
  );
}
