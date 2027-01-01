import { Directory, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import { useThemeContext } from '@/design-system/ThemeProvider';

const FLASH = ['off', 'auto', 'on'] as const;

function folderBytes(name: string): number {
  try {
    const folder = new Directory(Paths.document, name);
    return folder.exists ? (folder.size ?? 0) : 0;
  } catch {
    return 0;
  }
}

const megabytes = (bytes: number) => `${(bytes / 1048576).toFixed(1)} MB`;

export function AppSettings() {
  const theme = useThemeContext();
  const [usage, setUsage] = useState({ photos: 0, free: 0 });

  useFocusEffect(
    useCallback(() => {
      setUsage({ photos: folderBytes('media'), free: Paths.availableDiskSpace });
    }, []),
  );

  if (!theme) return null;
  const { colors, preferences, updatePreferences } = theme;
  const text = { color: colors.textPrimary };
  const muted = { color: colors.textSecondary };
  const card = { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12 };
  const title = { ...text, fontSize: 18, fontWeight: '600' as const };

  async function toggleLock(on: boolean) {
    if (on) {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        Alert.alert('No screen lock', 'Set a PIN or fingerprint on your phone first.');
        return;
      }
    }
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm' });
    if (result.success) updatePreferences({ appLock: on });
  }

  return (
    <>
      <View style={card}>
        <Text style={title}>Camera and privacy</Text>
        <Text style={muted}>Flash when the camera opens</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {FLASH.map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityState={{ selected: preferences.defaultFlash === mode }}
              onPress={() => updatePreferences({ defaultFlash: mode })}
              style={{
                padding: 12,
                borderRadius: 10,
                backgroundColor:
                  preferences.defaultFlash === mode ? colors.accent : colors.surfaceMuted,
              }}
            >
              <Text
                style={preferences.defaultFlash === mode ? { color: colors.accentContrast } : text}
              >
                {mode}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[text, { flex: 1 }]}>Lock app with fingerprint or PIN</Text>
          <Switch value={preferences.appLock} onValueChange={(on) => void toggleLock(on)} />
        </View>
      </View>
      <View style={card}>
        <Text style={title}>Storage</Text>
        <Text style={text}>Photos and media: {megabytes(usage.photos)}</Text>
        <Text style={muted}>Free on this phone: {megabytes(usage.free)}</Text>
      </View>
      <View style={card}>
        <Text style={title}>About and privacy</Text>
        <Text style={muted}>
          Your photos stay on this phone. DailyFrame has no account, analytics or ads. A backup
          leaves the phone only if you save, share or upload it to your own Google Drive. Backups
          are not encrypted. Uninstalling the app deletes its data.
        </Text>
      </View>
    </>
  );
}
