import { File } from 'expo-file-system';
import { friendlyMessage } from '@/shared/friendlyMessage';
import { reloadAppAsync } from 'expo';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { BackupArchiveAdapter, ZipStoreArchiveAdapter } from '@/data/backup/BackupArchiveAdapter';
import { BackupIntegrityService } from '@/data/backup/BackupIntegrityService';
import { BackupRepository } from '@/data/backup/BackupRepository';
import { BackupService } from '@/data/backup/BackupService';
import { RestoreService } from '@/data/backup/RestoreService';
import { initializeDatabase } from '@/data/database/client';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import * as Drive from '@/platform/drive/DriveBackup';

const adapter: BackupArchiveAdapter = new ZipStoreArchiveAdapter();

export function DriveSettings() {
  const { colors, radius, space, typography } = useThemeTokens();
  const [email, setEmail] = useState(Drive.connectedEmail);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Drive.restoreSession().then(setEmail, () => undefined);
  }, []);

  async function run(message: string, action: () => Promise<string | null>) {
    setBusy(true);
    setStatus(message);
    try {
      setStatus(await action());
    } catch (error) {
      setStatus(error instanceof Error ? friendlyMessage(error.message) : 'Google Drive failed.');
    } finally {
      setBusy(false);
    }
  }

  const connect = async () => {
    setEmail(await Drive.connectDrive());
    return null;
  };

  const backUp = async () => {
    const db = await initializeDatabase();
    const service = new BackupService(
      db,
      adapter,
      new BackupIntegrityService(),
      new BackupRepository(),
    );
    const { archivePath } = await service.createBackup({
      onProgress: (p) => setStatus(p.message.replace(/ media\/.*/, ' files…')),
    });
    setStatus('Uploading to Google Drive…');
    const file = new File(archivePath);
    try {
      await Drive.uploadBackup(archivePath, file.name);
    } finally {
      if (file.exists) file.delete();
    }
    return 'Backed up to Google Drive.';
  };

  const restore = async () => {
    // Three copies are kept, which is also the most buttons an Android alert can show.
    const backups = (await Drive.listDriveBackups()).slice(0, 3);
    if (!backups.length) return 'No backup found in Google Drive.';
    const chosen = await new Promise<Drive.DriveFile | null>((resolve) =>
      Alert.alert(
        'Replace everything?',
        'Choose a backup (UTC time). Current data will be replaced. Tap outside to cancel.',
        backups.map((backup) => ({
          text: backup.createdTime.slice(5, 16).replace('T', ' '),
          onPress: () => resolve(backup),
        })),
        { cancelable: true, onDismiss: () => resolve(null) },
      ),
    );
    if (!chosen) return null;
    const path = await Drive.downloadBackup(chosen.id);
    try {
      const db = await initializeDatabase();
      await new RestoreService(db, adapter, new BackupIntegrityService()).restoreBackup(path);
    } finally {
      const file = new File(path);
      if (file.exists) file.delete();
    }
    await reloadAppAsync();
    return 'Restored.';
  };

  const button = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ padding: 12 }}>
      <Text style={[typography.button, { color: busy ? colors.textSecondary : colors.accent }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        padding: space[4],
        gap: space[2],
      }}
    >
      <Text style={[typography.heading3, { color: colors.textPrimary }]}>Google Drive backup</Text>
      <Text style={[typography.caption, { color: colors.textSecondary }]}>
        {email ?? 'Optional. Nothing is uploaded unless you tap Back up.'}
      </Text>
      {email ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {button('Back up now', () => void run('Backing up…', backUp))}
          {button('Restore', () => void run('Restoring…', restore))}
          {button(
            'Disconnect',
            () =>
              void run('Disconnecting…', async () => {
                await Drive.disconnectDrive();
                setEmail(null);
                return null;
              }),
          )}
        </View>
      ) : (
        button('Connect Google Drive', () => void run('Connecting…', connect))
      )}
      {status ? <Text style={{ color: colors.textPrimary }}>{status}</Text> : null}
    </View>
  );
}
