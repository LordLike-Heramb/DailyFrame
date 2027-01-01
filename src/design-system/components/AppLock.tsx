import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, Text, View } from 'react-native';

import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

// Short trips to the photo picker or share sheet should not lock the app.
const GRACE_MS = 60_000;

export function AppLock() {
  const { colors, preferences, typography } = useThemeTokens();
  const enabled = preferences?.appLock ?? false;
  // Decided once at startup, so switching the lock on does not lock you out mid-session.
  const [locked, setLocked] = useState(enabled);
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    const change = enabled
      ? ScreenCapture.preventScreenCaptureAsync()
      : ScreenCapture.allowScreenCaptureAsync();
    void change.catch(() => undefined);
  }, [enabled]);

  const unlock = useCallback(async () => {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    // If the phone's screen lock was removed, do not trap the person out of their photos.
    if (level === LocalAuthentication.SecurityLevel.NONE) return setLocked(false);
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock DailyFrame',
    });
    if (result.success) setLocked(false);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active' || leftAt.current === null) return;
      if (enabled && Date.now() - leftAt.current > GRACE_MS) setLocked(true);
      leftAt.current = null;
    });
    return () => sub.remove();
  }, [enabled]);

  return (
    <Modal visible={enabled && locked} animationType="none" onRequestClose={() => undefined}>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 24,
          backgroundColor: colors.background,
        }}
      >
        <Text style={[typography.heading2, { color: colors.textPrimary }]}>
          DailyFrame is locked
        </Text>
        <Pressable accessibilityRole="button" onPress={() => void unlock()} style={{ padding: 16 }}>
          <Text style={[typography.button, { color: colors.accent }]}>Unlock</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
