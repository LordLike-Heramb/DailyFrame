import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ZipStoreArchiveAdapter } from '@/data/backup/BackupArchiveAdapter';
import { BackupIntegrityService } from '@/data/backup/BackupIntegrityService';
import { BackupRepository, type BackupMetadata } from '@/data/backup/BackupRepository';
import { BackupService, type BackupProgress } from '@/data/backup/BackupService';
import { RestoreService, type RestoreProgress } from '@/data/backup/RestoreService';
import { initializeDatabase } from '@/data/database/client';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import { BACKUP_FORMAT_VERSION } from '@/domain/backup/BackupManifest';
import { getAppConfig } from '@/shared/config/env';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SettingsScreen() {
  const { colors, space, typography, radius } = useThemeTokens();
  const config = getAppConfig();

  const [metadata, setMetadata] = useState<BackupMetadata>({
    lastBackupAt: null,
    lastBackupFormatVersion: null,
    lastBackupAppVersion: null,
  });
  const [backupProgress, setBackupProgress] = useState<BackupProgress | null>(null);
  const [restoreProgress, setRestoreProgress] = useState<RestoreProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const backupRepo = useMemo(() => new BackupRepository(), []);
  const archiveAdapter = useMemo(() => new ZipStoreArchiveAdapter(), []);
  const integrityService = useMemo(() => new BackupIntegrityService(), []);

  useEffect(() => {
    let mounted = true;
    void backupRepo.getMetadata().then((meta) => {
      if (mounted) {
        setMetadata(meta);
      }
    });
    return () => {
      mounted = false;
    };
  }, [backupRepo]);

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleCreateBackup = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsWorking(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const db = await initializeDatabase();
      const backupService = new BackupService(db, archiveAdapter, integrityService, backupRepo);
      const result = await backupService.createBackup({
        signal: controller.signal,
        onProgress: (p) => setBackupProgress(p),
      });

      const meta = await backupRepo.getMetadata();
      setMetadata(meta);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.archivePath, {
          mimeType: 'application/zip',
          dialogTitle: 'Save DailyFrame Backup',
        });
      }

      setStatusMessage(
        `Backup created (${formatBytes(result.archiveByteSize)}, ${result.manifest.counts.photos} photos, ${result.manifest.media.length} media files).`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backup failed';
      setErrorMessage(msg);
    } finally {
      setIsWorking(false);
      setBackupProgress(null);
      abortControllerRef.current = null;
    }
  }, [archiveAdapter, integrityService, backupRepo]);

  const handleRestoreBackup = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const picked = await File.pickFileAsync();
      const pickedFile = Array.isArray(picked) ? picked[0] : picked;
      if (!pickedFile) {
        return;
      }

      setIsWorking(true);
      const db = await initializeDatabase();
      const restoreService = new RestoreService(db, archiveAdapter, integrityService);
      const inspection = await restoreService.inspectBackup(pickedFile.uri);

      if (!inspection.compatibility.compatible) {
        setIsWorking(false);
        setErrorMessage(inspection.compatibility.errors.join(' '));
        return;
      }

      if (!inspection.hasSufficientStorage) {
        setIsWorking(false);
        setErrorMessage(
          `Insufficient storage. Required: ${formatBytes(inspection.requiredBytes)}.`,
        );
        return;
      }

      const warningsText =
        inspection.compatibility.warnings.length > 0
          ? `\n\nWarnings:\n• ${inspection.compatibility.warnings.join('\n• ')}`
          : '';

      setIsWorking(false);

      Alert.alert(
        'Confirm Restore',
        `Created: ${new Date(inspection.manifest.createdAt).toLocaleString()}\n` +
          `Collections: ${inspection.manifest.counts.collections}\n` +
          `Photos: ${inspection.manifest.counts.photos}\n` +
          `Videos: ${inspection.manifest.counts.videoProjects}\n` +
          `Required space: ${formatBytes(inspection.requiredBytes)}` +
          warningsText +
          `\n\nThis will replace your current DailyFrame data. Continue?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setIsWorking(true);
                const controller = new AbortController();
                abortControllerRef.current = controller;
                try {
                  const restored = await restoreService.restoreBackup(pickedFile.uri, {
                    signal: controller.signal,
                    onProgress: (p) => setRestoreProgress(p),
                  });
                  setStatusMessage(
                    `Restore complete: ${restored.counts.collections} collections, ${restored.counts.photos} photos. Restart the app to reload all views.`,
                  );
                } catch (err) {
                  const msg = err instanceof Error ? err.message : 'Restore failed';
                  setErrorMessage(msg);
                } finally {
                  setIsWorking(false);
                  setRestoreProgress(null);
                  abortControllerRef.current = null;
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      setIsWorking(false);
      const msg = err instanceof Error ? err.message : 'Failed to inspect backup file';
      setErrorMessage(msg);
    }
  }, [archiveAdapter, integrityService]);

  const activeProgress = backupProgress ?? restoreProgress;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={[styles.container, { gap: space[5] }]}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>Settings</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {config.appName} v{config.appVersion} ({config.environment})
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[4],
              gap: space[3],
            },
          ]}
        >
          <Text style={[typography.heading2, { color: colors.textPrimary }]}>
            Backup &amp; Restore
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            Format v{BACKUP_FORMAT_VERSION} (unencrypted local ZIP archive). Store backups in a
            trusted location.
          </Text>

          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Last backup:{' '}
            {metadata.lastBackupAt
              ? new Date(metadata.lastBackupAt).toLocaleString()
              : 'Never'}
          </Text>

          {activeProgress ? (
            <View style={[styles.progressBox, { gap: space[2] }]}>
              <ActivityIndicator color={colors.accent} />
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {activeProgress.message} ({activeProgress.completed}/{activeProgress.total})
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={handleCancel}
                style={[
                  styles.button,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: radius.control,
                    paddingVertical: space[2],
                    paddingHorizontal: space[3],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.actions, { gap: space[3] }]}>
              <Pressable
                accessibilityRole="button"
                disabled={isWorking}
                onPress={() => void handleCreateBackup()}
                style={[
                  styles.button,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.control,
                    paddingVertical: space[3],
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.surface }]}>Create Backup</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={isWorking}
                onPress={() => void handleRestoreBackup()}
                style={[
                  styles.button,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: radius.control,
                    paddingVertical: space[3],
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>
                  Restore Backup
                </Text>
              </Pressable>
            </View>
          )}

          {statusMessage ? (
            <Text style={[typography.caption, { color: colors.accent }]}>{statusMessage}</Text>
          ) : null}
          {errorMessage ? (
            <Text style={[typography.caption, { color: colors.danger }]}>{errorMessage}</Text>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 32,
  },
  card: {
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: {
    alignItems: 'flex-start',
  },
});
