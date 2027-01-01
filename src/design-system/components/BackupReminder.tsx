import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';

import { BackupRepository } from '@/data/backup/BackupRepository';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

const DAYS = 14;

export function BackupReminder() {
  const { colors, typography } = useThemeTokens();
  const [message, setMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void new BackupRepository().getMetadata().then(({ lastBackupAt }) => {
        const age = lastBackupAt ? (Date.now() - Date.parse(lastBackupAt)) / 86_400_000 : null;
        if (age === null) setMessage('You have not backed up yet. See Settings.');
        else setMessage(age > DAYS ? `Last backup was ${Math.floor(age)} days ago.` : null);
      });
    }, []),
  );

  return message ? (
    <Text style={[typography.caption, { color: colors.textSecondary, paddingBottom: 8 }]}>
      {message}
    </Text>
  ) : null;
}
