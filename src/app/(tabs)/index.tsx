import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { CollectionType, CollectionWithStats } from '@/domain/entities/Collection';

const COLLECTION_TYPES: readonly { value: CollectionType; label: string }[] = [
  { value: 'album', label: 'Album' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom' },
];

export default function CollectionsScreen() {
  const router = useRouter();
  const { colors, radius, space, touchTarget, typography } = useThemeTokens();
  const { isReady, initError, collectionRepo, photoStorage } = usePersistence();

  const [collections, setCollections] = useState<CollectionWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [collectionType, setCollectionType] = useState<CollectionType>('album');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadCollections = useCallback(async () => {
    if (!isReady) return;
    setLoading(true);
    setError(null);
    try {
      const list = await collectionRepo.listWithStats();
      setCollections(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collections');
    } finally {
      setLoading(false);
    }
  }, [collectionRepo, isReady]);

  useFocusEffect(
    useCallback(() => {
      void loadCollections();
    }, [loadCollections]),
  );

  async function handleCreate() {
    setCreateError(null);
    if (!name.trim()) {
      setCreateError('Please enter a collection name.');
      return;
    }

    if (collectionType === 'custom') {
      const dateRe = /^\d{4}-\d{2}-\d{2}$/;
      if (customStartDate.trim() && !dateRe.test(customStartDate.trim())) {
        setCreateError('Start date must be YYYY-MM-DD');
        return;
      }
      if (customEndDate.trim() && !dateRe.test(customEndDate.trim())) {
        setCreateError('End date must be YYYY-MM-DD');
        return;
      }
      if (
        customStartDate.trim() &&
        customEndDate.trim() &&
        customStartDate.trim() > customEndDate.trim()
      ) {
        setCreateError('Start date must be on or before end date');
        return;
      }
    }

    setSaving(true);
    try {
      const timezoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const customRangeNote =
        collectionType === 'custom' && (customStartDate.trim() || customEndDate.trim())
          ? `Dates: ${customStartDate.trim() || '...'} to ${customEndDate.trim() || '...'}`
          : '';
      const finalDescription = [description.trim(), customRangeNote].filter(Boolean).join(' · ');
      const created = await collectionRepo.create({
        name: name.trim(),
        description: finalDescription || null,
        collectionType,
        timezoneId,
      });
      setModalVisible(false);
      setName('');
      setDescription('');
      setCollectionType('album');
      setCustomStartDate('');
      setCustomEndDate('');
      await loadCollections();
      router.push(`/collections/${created.id}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create collection');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[4] }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: space[1] }}>
            <Text style={[typography.display, { color: colors.textPrimary }]}>Collections</Text>
            <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
              Private, offline-first photo journals
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: space[2] }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open camera"
              onPress={() => router.push('/camera')}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderRadius: radius.control,
                  minHeight: touchTarget.min,
                  paddingHorizontal: space[3],
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>Camera</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create new collection"
              onPress={() => setModalVisible(true)}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.accent,
                  borderRadius: radius.control,
                  minHeight: touchTarget.min,
                  paddingHorizontal: space[4],
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>New</Text>
            </Pressable>
          </View>
        </View>

        {initError || error ? (
          <PlaceholderState
            badge="Error"
            title="Unable to load collections"
            description={initError ?? error ?? 'Unknown error'}
          />
        ) : !isReady || loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : collections.length === 0 ? (
          <PlaceholderState
            badge="Empty"
            title="No collections yet"
            description="Tap New to create your first album, monthly, yearly, or custom collection."
          />
        ) : (
          <FlatList
            data={collections}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ gap: space[3], paddingBottom: space[6] }}
            renderItem={({ item }) => {
              const coverUri = item.coverRelativePath
                ? photoStorage.resolveRelativePath(item.coverRelativePath)
                : null;
              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/collections/${item.id}`)}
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
                  {coverUri ? (
                    <Image
                      source={{ uri: coverUri }}
                      style={[styles.cover, { borderRadius: radius.control }]}
                      contentFit="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.coverPlaceholder,
                        { backgroundColor: colors.surfaceMuted, borderRadius: radius.control },
                      ]}
                    >
                      <Text style={[typography.caption, { color: colors.textSecondary }]}>
                        No cover
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: space[1] }}>
                    <View style={styles.cardMetaRow}>
                      <Text
                        style={[typography.heading3, { color: colors.textPrimary, flex: 1 }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <View
                        style={[
                          styles.typePill,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderRadius: radius.pill,
                            paddingHorizontal: space[2],
                            paddingVertical: space[1],
                          },
                        ]}
                      >
                        <Text style={[typography.caption, { color: colors.textSecondary }]}>
                          {item.collectionType}
                        </Text>
                      </View>
                    </View>
                    {item.description ? (
                      <Text
                        style={[typography.bodySmall, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {item.description}
                      </Text>
                    ) : null}
                    <Text style={[typography.caption, { color: colors.textSecondary }]}>
                      {item.photoCount} {item.photoCount === 1 ? 'photo' : 'photos'} · Created{' '}
                      {item.createdAt.slice(0, 10)}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>

      <Modal visible={modalVisible} animationType="slide" transparent>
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
            <Text style={[typography.heading2, { color: colors.textPrimary }]}>New collection</Text>

            <View style={{ gap: space[2] }}>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. 2026 Everyday"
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
            </View>

            <View style={{ gap: space[2] }}>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                Description (optional)
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Notes about this collection"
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
            </View>

            <View style={{ gap: space[2] }}>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>Type</Text>
              <View style={[styles.typeRow, { gap: space[2] }]}>
                {COLLECTION_TYPES.map((t) => {
                  const selected = collectionType === t.value;
                  return (
                    <Pressable
                      key={t.value}
                      onPress={() => setCollectionType(t.value)}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: selected ? colors.accent : colors.surfaceMuted,
                          borderRadius: radius.pill,
                          paddingHorizontal: space[3],
                          paddingVertical: space[2],
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          { color: selected ? colors.accentContrast : colors.textPrimary },
                        ]}
                      >
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {collectionType === 'custom' ? (
              <View style={{ flexDirection: 'row', gap: space[2] }}>
                <View style={{ flex: 1, gap: space[1] }}>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    Start date (YYYY-MM-DD)
                  </Text>
                  <TextInput
                    value={customStartDate}
                    onChangeText={setCustomStartDate}
                    placeholder="2026-01-01"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      typography.bodySmall,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.border,
                        borderRadius: radius.control,
                        padding: space[2],
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1, gap: space[1] }}>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    End date (YYYY-MM-DD)
                  </Text>
                  <TextInput
                    value={customEndDate}
                    onChangeText={setCustomEndDate}
                    placeholder="2026-12-31"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      typography.bodySmall,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.border,
                        borderRadius: radius.control,
                        padding: space[2],
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}

            {createError ? (
              <Text style={[typography.bodySmall, { color: colors.danger }]}>{createError}</Text>
            ) : null}

            <View style={[styles.modalActions, { gap: space[3] }]}>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={[
                  styles.secondaryButton,
                  {
                    borderColor: colors.border,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={saving}
                onPress={() => void handleCreate()}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.accentContrast }]}>
                  {saving ? 'Creating...' : 'Create'}
                </Text>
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
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { flexDirection: 'row', borderWidth: 1, alignItems: 'center' },
  cover: { width: 72, height: 72 },
  coverPlaceholder: { width: 72, height: 72, justifyContent: 'center', alignItems: 'center' },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typePill: {},
  primaryButton: { justifyContent: 'center', alignItems: 'center' },
  secondaryButton: { justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 20 },
  modalCard: {},
  input: { borderWidth: 1 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap' },
  typeChip: {},
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
