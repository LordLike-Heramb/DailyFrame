import { reloadAppAsync } from 'expo';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { ZipStoreArchiveAdapter } from '@/data/backup/BackupArchiveAdapter';
import { BackupIntegrityService } from '@/data/backup/BackupIntegrityService';
import { BackupRepository } from '@/data/backup/BackupRepository';
import { BackupService } from '@/data/backup/BackupService';
import { decrypt, encrypt, type Sink, type Source } from '@/data/backup/encryption';
import { RestoreService } from '@/data/backup/RestoreService';
import { initializeDatabase } from '@/data/database/client';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { friendlyMessage } from '@/shared/friendlyMessage';

async function transform(
  from: File,
  to: File,
  run: (source: Source, sink: Sink) => Promise<void>,
): Promise<void> {
  to.create({ overwrite: true });
  const input = from.open();
  const output = to.open();
  try {
    await run(
      {
        size: input.size ?? 0,
        read: (offset, length) => {
          input.offset = offset;
          return input.readBytes(length);
        },
      },
      (bytes) => output.writeBytes(bytes),
    );
  } finally {
    input.close();
    output.close();
  }
}

const remove = (file: File) => {
  if (file.exists) file.delete();
};

async function createEncrypted(password: string): Promise<void> {
  const db = await initializeDatabase();
  const { archivePath } = await new BackupService(
    db,
    new ZipStoreArchiveAdapter(),
    new BackupIntegrityService(),
    new BackupRepository(),
  ).createBackup();
  const plain = new File(archivePath);
  const sealed = new File(Paths.cache, `DailyFrame-${new Date().toISOString().slice(0, 10)}.dfenc`);
  try {
    await transform(plain, sealed, (source, sink) =>
      encrypt(source, sink, password, Crypto.getRandomBytes(23)),
    );
  } finally {
    remove(plain);
  }
  await Sharing.shareAsync(sealed.uri, { mimeType: 'application/octet-stream' });
}

async function restoreEncrypted(password: string): Promise<boolean> {
  const picked = await File.pickFileAsync({});
  if (picked.canceled || !picked.result) return false;
  const plain = new File(Paths.cache, 'decrypted.dfbackup');
  try {
    await transform(picked.result, plain, (source, sink) => decrypt(source, sink, password));
    const db = await initializeDatabase();
    await new RestoreService(
      db,
      new ZipStoreArchiveAdapter(),
      new BackupIntegrityService(),
    ).restoreBackup(plain.uri);
  } finally {
    remove(plain);
  }
  return true;
}

export function EncryptedBackup() {
  const { colors, radius, space, typography } = useThemeTokens();
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    if (password.length < 8) {
      setStatus('Use at least 8 characters.');
      return;
    }
    setBusy(true);
    setStatus('Working… keep the app open.');
    try {
      await action();
      setStatus(null);
      setPassword('');
    } catch (error) {
      setStatus(error instanceof Error ? friendlyMessage(error.message) : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  const restore = () =>
    Alert.alert('Replace everything?', 'Current data will be replaced by the backup.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Choose file',
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            if (await restoreEncrypted(password)) await reloadAppAsync();
          }),
      },
    ]);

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
      <Text style={[typography.heading3, { color: colors.textPrimary }]}>Encrypted backup</Text>
      <Text style={[typography.caption, { color: colors.textSecondary }]}>
        A forgotten password cannot be recovered.
      </Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        placeholder="Password (8+ characters)"
        placeholderTextColor={colors.textSecondary}
        style={{
          color: colors.textPrimary,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.control,
          padding: space[3],
        }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {button('Create and share', () => void run(() => createEncrypted(password)))}
        {button('Restore', restore)}
      </View>
      {status ? <Text style={{ color: colors.textPrimary }}>{status}</Text> : null}
    </View>
  );
}
