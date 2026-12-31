import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Collection } from '@/domain/entities/Collection';
import type { MediaAsset, Photo } from '@/domain/entities/Photo';
import { asCollectionId } from '@/domain/value-objects/Id';
import { parseLocalDate, todayInTimezone } from '@/domain/value-objects/LocalDate';
import { pickGalleryPhotos, type PickedGalleryPhoto } from '@/platform/media/GalleryPicker';
import { ReminderScheduler } from '@/platform/notifications/ReminderScheduler';

interface PhotoWithUri {
  readonly photo: Photo;
  readonly uri: string;
}

export default function CollectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, radius, space, touchTarget, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo, photoStorage, photoImportService } = usePersistence();

  const [collection, setCollection] = useState<Collection | null>(null);
  const [photos, setPhotos] = useState<PhotoWithUri[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editVisible, setEditVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');

  const [pendingPicks, setPendingPicks] = useState<PickedGalleryPhoto[]>([]);
  const [assignedDateInput, setAssignedDateInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const collectionId = id ? asCollectionId(id) : null;

  const loadData = useCallback(async () => {
    if (!isReady || !collectionId) return;
    setLoading(true);
    setError(null);
    try {
      const col = await collectionRepo.findById(collectionId);
      if (!col) {
        setError('Collection not found.');
        setCollection(null);
        return;
      }
      setCollection(col);
      setEditName(col.name);
      setEditDescription(col.description ?? '');
      setReminderEnabled(col.reminderEnabled);
      setReminderTime(col.reminderLocalTime ?? '20:00');
      setAssignedDateInput(todayInTimezone(col.timezoneId));

      const rawPhotos = await photoRepo.listByCollection(collectionId);
      const resolved: PhotoWithUri[] = [];
      for (const p of rawPhotos) {
        const asset: MediaAsset | null = await photoRepo.findMediaAssetById(p.originalAssetId);
        if (asset) {
          resolved.push({
            photo: p,
            uri: photoStorage.resolveRelativePath(asset.relativePath),
          });
        }
      }
      setPhotos(resolved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection');
    } finally {
      setLoading(false);
    }
  }, [collectionId, collectionRepo, isReady, photoRepo, photoStorage]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, PhotoWithUri[]>();
    for (const item of photos) {
      const list = groups.get(item.photo.assignedLocalDate) ?? [];
      list.push(item);
      groups.set(item.photo.assignedLocalDate, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0));
  }, [photos]);

  async function handleSaveReminder(nextEnabled: boolean, nextTime: string) {
    if (!collection) return;
    const scheduler = new ReminderScheduler();
    const outcome = await scheduler.syncCollectionReminder({
      collectionId: collection.id,
      collectionName: collection.name,
      enabled: nextEnabled,
      localTime: nextTime,
    });

    if (outcome.status === 'permission_denied') {
      Alert.alert(
        'Permission denied',
        'Notification permission is required to schedule daily reminders.',
      );
      setReminderEnabled(false);
      return;
    }
    if (outcome.status === 'invalid_time') {
      Alert.alert('Invalid time', 'Please enter a valid 24-hour time (HH:MM).');
      return;
    }

    const updated = await collectionRepo.updateReminder(
      collection.id,
      nextEnabled,
      nextEnabled ? nextTime : null,
    );
    setCollection(updated);
    setReminderEnabled(updated.reminderEnabled);
  }

  async function handleSaveEdit() {
    if (!collection) return;
    try {
      const updated = await collectionRepo.update(collection.id, {
        name: editName,
        description: editDescription,
      });
      setCollection(updated);
      setEditVisible(false);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update collection');
    }
  }

  function confirmDeleteCollection() {
    if (!collection) return;
    Alert.alert(
      'Delete collection',
      `Delete "${collection.name}"? This removes the collection and its photo assignments.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await collectionRepo.deleteById(collection.id);
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)');
              }
            })();
          },
        },
      ],
    );
  }

  async function handlePickPhotos(multiple: boolean) {
    setImportError(null);
    const outcome = await pickGalleryPhotos({ allowsMultipleSelection: multiple });
    if (outcome.status === 'permission_denied') {
      setImportError('Gallery permission was denied. Enable photo access in system settings.');
      return;
    }
    if (outcome.status === 'error') {
      setImportError(outcome.message);
      return;
    }
    if (outcome.status === 'selected') {
      setPendingPicks(outcome.photos);
    }
  }

  async function handleConfirmImport() {
    if (!collection || pendingPicks.length === 0) return;
    setImportError(null);
    setImporting(true);

    try {
      const assignedDate = parseLocalDate(assignedDateInput.trim());
      for (let i = 0; i < pendingPicks.length; i += 1) {
        const pick = pendingPicks[i];
        if (!pick) continue;
        setImportProgress(`Importing ${i + 1} of ${pendingPicks.length}...`);
        await photoImportService.importPhoto({
          sourceUri: pick.uri,
          extension: pick.extension,
          mimeType: pick.mimeType,
          collectionId: collection.id,
          collectionTimezoneId: collection.timezoneId,
          assignedLocalDate: assignedDate,
          capturedAtUtc: pick.capturedAtUtc,
          importSource: 'gallery',
          width: pick.width,
          height: pick.height,
        });
      }
      setPendingPicks([]);
      setImportProgress(null);
      await loadData();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import selected photos');
      setImportProgress(null);
    } finally {
      setImporting(false);
    }
  }

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[4] }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.navBtn, { minHeight: touchTarget.min, justifyContent: 'center' }]}
          >
            <Text style={[typography.button, { color: colors.accent }]}>Back</Text>
          </Pressable>
          {collection ? (
            <View style={[styles.topActions, { gap: space[2] }]}>
              <Pressable onPress={() => setEditVisible(true)} style={styles.navBtn}>
                <Text style={[typography.button, { color: colors.accent }]}>Edit</Text>
              </Pressable>
              <Pressable onPress={confirmDeleteCollection} style={styles.navBtn}>
                <Text style={[typography.button, { color: colors.danger }]}>Delete</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : error || !collection ? (
          <PlaceholderState
            badge="Error"
            title="Collection unavailable"
            description={error ?? 'Collection could not be loaded.'}
          />
        ) : (
          <ScrollView contentContainerStyle={{ gap: space[4], paddingBottom: space[8] }}>
            <View style={{ gap: space[1] }}>
              <Text style={[typography.display, { color: colors.textPrimary }]}>
                {collection.name}
              </Text>
              {collection.description ? (
                <Text style={[typography.body, { color: colors.textSecondary }]}>
                  {collection.description}
                </Text>
              ) : null}
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {collection.collectionType} · {photos.length}{' '}
                {photos.length === 1 ? 'photo' : 'photos'} · {collection.timezoneId}
              </Text>
            </View>

            <View
              style={[
                styles.pendingBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.card,
                  padding: space[3],
                  gap: space[2],
                },
              ]}
            >
              <View style={styles.topBar}>
                <Text style={[typography.bodySmall, { color: colors.textPrimary }]}>
                  Daily reminder
                </Text>
                <Switch
                  value={reminderEnabled}
                  onValueChange={(val) => void handleSaveReminder(val, reminderTime)}
                />
              </View>
              {reminderEnabled ? (
                <View style={[styles.importRow, { gap: space[2] }]}>
                  <TextInput
                    value={reminderTime}
                    onChangeText={setReminderTime}
                    placeholder="20:00"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      typography.bodySmall,
                      {
                        flex: 1,
                        color: colors.textPrimary,
                        borderColor: colors.border,
                        borderRadius: radius.control,
                        padding: space[2],
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => void handleSaveReminder(true, reminderTime)}
                    style={[
                      styles.actionButton,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderRadius: radius.control,
                        minHeight: touchTarget.min,
                        paddingHorizontal: space[3],
                      },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.textPrimary }]}>
                      Save Time
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            <View style={[styles.importRow, { gap: space[2] }]}>
              <Pressable
                onPress={() => void handlePickPhotos(false)}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.accentContrast }]}>Add Photo</Text>
              </Pressable>
              <Pressable
                onPress={() => void handlePickPhotos(true)}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>
                  Import Multiple
                </Text>
              </Pressable>
            </View>

            {importError ? (
              <Text style={[typography.bodySmall, { color: colors.danger }]}>{importError}</Text>
            ) : null}

            {pendingPicks.length > 0 ? (
              <View
                style={[
                  styles.pendingBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.card,
                    padding: space[4],
                    gap: space[3],
                  },
                ]}
              >
                <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                  Ready to import ({pendingPicks.length})
                </Text>
                <ScrollView horizontal contentContainerStyle={{ gap: space[2] }}>
                  {pendingPicks.map((p, idx) => (
                    <Image
                      key={`${p.uri}-${idx}`}
                      source={{ uri: p.uri }}
                      style={[styles.previewThumb, { borderRadius: radius.control }]}
                      contentFit="cover"
                    />
                  ))}
                </ScrollView>
                <View style={{ gap: space[1] }}>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    Assigned date (YYYY-MM-DD, today or past only)
                  </Text>
                  <TextInput
                    value={assignedDateInput}
                    onChangeText={setAssignedDateInput}
                    style={[
                      styles.input,
                      typography.body,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.border,
                        borderRadius: radius.control,
                        padding: space[2],
                      },
                    ]}
                  />
                </View>
                {importProgress ? (
                  <Text style={[typography.bodySmall, { color: colors.accent }]}>
                    {importProgress}
                  </Text>
                ) : null}
                <View style={[styles.importRow, { gap: space[2] }]}>
                  <Pressable
                    disabled={importing}
                    onPress={() => setPendingPicks([])}
                    style={[
                      styles.actionButton,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderRadius: radius.control,
                        minHeight: touchTarget.min,
                        paddingHorizontal: space[4],
                      },
                    ]}
                  >
                    <Text style={[typography.button, { color: colors.textPrimary }]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    disabled={importing}
                    onPress={() => void handleConfirmImport()}
                    style={[
                      styles.actionButton,
                      {
                        backgroundColor: colors.accent,
                        borderRadius: radius.control,
                        minHeight: touchTarget.min,
                        paddingHorizontal: space[4],
                      },
                    ]}
                  >
                    <Text style={[typography.button, { color: colors.accentContrast }]}>
                      {importing ? 'Importing...' : 'Confirm Import'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {photos.length === 0 ? (
              <PlaceholderState
                badge="Empty"
                title="No photos in this collection"
                description="Use Add Photo or Import Multiple to assign photographs to a date."
              />
            ) : (
              groupedByDate.map(([date, items]) => (
                <View key={date} style={{ gap: space[2] }}>
                  <Text style={[typography.heading3, { color: colors.textPrimary }]}>{date}</Text>
                  <View style={[styles.grid, { gap: space[2] }]}>
                    {items.map((item) => (
                      <Pressable
                        key={item.photo.id}
                        onPress={() => router.push(`/photos/${item.photo.id}`)}
                        style={[styles.gridItem, { borderRadius: radius.control }]}
                      >
                        <Image
                          source={{ uri: item.uri }}
                          style={[styles.gridImage, { borderRadius: radius.control }]}
                          contentFit="cover"
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>

      <Modal visible={editVisible} animationType="slide" transparent>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.card,
                padding: space[5],
                gap: space[4],
              },
            ]}
          >
            <Text style={[typography.heading2, { color: colors.textPrimary }]}>
              Edit collection
            </Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Collection name"
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                typography.body,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  borderRadius: radius.control,
                  padding: space[3],
                },
              ]}
            />
            <TextInput
              value={editDescription}
              onChangeText={setEditDescription}
              placeholder="Description"
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                typography.body,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  borderRadius: radius.control,
                  padding: space[3],
                },
              ]}
            />
            <View style={[styles.importRow, { justifyContent: 'flex-end', gap: space[3] }]}>
              <Pressable onPress={() => setEditVisible(false)} style={styles.navBtn}>
                <Text style={[typography.button, { color: colors.textPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSaveEdit()}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.accentContrast }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  navBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  importRow: { flexDirection: 'row', alignItems: 'center' },
  actionButton: { justifyContent: 'center', alignItems: 'center' },
  pendingBox: { borderWidth: 1 },
  previewThumb: { width: 64, height: 64 },
  input: { borderWidth: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { width: '31%', aspectRatio: 1, overflow: 'hidden' },
  gridImage: { width: '100%', height: '100%' },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  modalCard: {},
});
