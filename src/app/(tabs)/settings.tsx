import { StyleSheet, Text, View } from 'react-native';

import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { getAppConfig } from '@/shared/config/env';

export default function SettingsScreen() {
  const { colors, space, typography } = useThemeTokens();
  const config = getAppConfig();

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[6] }]}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Settings</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {config.appName} v{config.appVersion} ({config.environment})
          </Text>
        </View>
        <PlaceholderState
          badge="Offline-first"
          title="Local-only configuration"
          description="Reminders, appearance preferences, and encrypted local backup/restore will be configured here."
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
