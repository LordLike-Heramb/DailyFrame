import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Pressable, Text, View } from 'react-native';

import type { BackgroundStyle } from './AnimatedBackdrop';
import { useThemeContext } from '@/design-system/ThemeProvider';

const STYLES: BackgroundStyle[] = ['off', 'glow', 'flow', 'bubbles'];

export function BackgroundSettings() {
  const theme = useThemeContext();
  if (!theme) return null;
  const { colors, preferences, updatePreferences } = theme;

  async function chooseImage() {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
      const asset = picked.assets?.[0];
      if (picked.canceled || !asset) return;
      const folder = new Directory(Paths.document, 'background');
      if (folder.exists) folder.delete();
      folder.create();
      // A new name each time, so the image cache does not show the old picture.
      const target = new File(folder, `bg-${Crypto.randomUUID()}.jpg`);
      await new File(asset.uri).copy(target);
      updatePreferences({ backgroundImage: target.name });
    } catch {
      Alert.alert('Could not set the background', 'Please try another image.');
    }
  }

  const chip = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        padding: 12,
        borderRadius: 10,
        backgroundColor: selected ? colors.accent : colors.surfaceMuted,
      }}
    >
      <Text style={{ color: selected ? colors.accentContrast : colors.textPrimary }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.textSecondary }}>Background</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {STYLES.map((s) =>
          chip(s.charAt(0).toUpperCase() + s.slice(1), preferences.backgroundStyle === s, () =>
            updatePreferences({ backgroundStyle: s }),
          ),
        )}
        {chip('Choose image', false, () => void chooseImage())}
        {preferences.backgroundImage
          ? chip('Remove image', false, () => updatePreferences({ backgroundImage: null }))
          : null}
      </View>
    </View>
  );
}
