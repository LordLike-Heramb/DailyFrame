import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Photo } from '@/domain/entities/Photo';
import { asPhotoId } from '@/domain/value-objects/Id';
import {
  COLLAGE_LAYOUTS,
  getCollageAspectRatioValue,
  replaceSlotPhoto,
  resizeSlotsForLayout,
  swapCollageSlots,
} from '@/domain/studio/CollageLayoutEngine';
import {
  DEFAULT_COLLAGE_PARAMETERS,
  type CollageLayoutId,
  type CollageParameters,
} from '@/domain/studio/CollageProject';
import {
  canRedo,
  canUndo,
  createHistoryStack,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryStack,
} from '@/domain/studio/HistoryStack';
import { SkiaCollageCanvas } from '@/platform/studio/SkiaCollageCanvas';

const BG_COLORS = ['#FFFFFF', '#F7F5F0', '#18181B', '#E7E5E4', '#DBEAFE', '#FCE7F3'];

export default function CollageMakerScreen() {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { colors, radius, space, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo, photoStorage, collageProjectRepo } = usePersistence();

  const [history, setHistory] = useState<HistoryStack<CollageParameters>>(() =>
    createHistoryStack(DEFAULT_COLLAGE_PARAMETERS),
  );
  const [availablePhotos, setAvailablePhotos] = useState<Photo[]>([]);
  const [photoUris, setPhotoUris] = useState<Record<string, string>>({});
  const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    async function loadPhotos() {
      const collections = await collectionRepo.listActive();
      const allPhotos: Photo[] = [];
      const uriMap: Record<string, string> = {};

      for (const col of collections) {
        const photos = await photoRepo.listByCollection(col.id);
        for (const p of photos) {
          allPhotos.push(p);
          const asset = await photoRepo.findMediaAssetById(p.originalAssetId);
          if (asset) {
            uriMap[p.id] = photoStorage.resolveRelativePath(asset.relativePath);
          }
        }
      }

      if (cancelled) return;
      setAvailablePhotos(allPhotos);
      setPhotoUris(uriMap);
      setLoading(false);
    }

    void loadPhotos();
    return () => {
      cancelled = true;
    };
  }, [collectionRepo, isReady, photoRepo, photoStorage]);

  const params = history.present;

  const handlePickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.9,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const localId = asPhotoId(`gallery_${Date.now()}`);
    setPhotoUris((prev) => ({ ...prev, [localId]: asset.uri }));
    const nextSlots = replaceSlotPhoto(params.slots, selectedSlotIndex, localId);
    setHistory((prev) => pushHistory(prev, { ...params, slots: nextSlots }));
  };
  const canvasWidth = Math.max(240, screenWidth - space[4] * 2);
  const canvasHeight = Math.round(canvasWidth / getCollageAspectRatioValue(params.aspectRatio));

  function updateParams(next: CollageParameters) {
    setHistory((prev) => pushHistory(prev, next));
  }

  function handleLayoutChange(layoutId: CollageLayoutId) {
    const nextSlots = resizeSlotsForLayout(params.slots, layoutId);
    updateParams({ ...params, layoutId, slots: nextSlots });
    if (selectedSlotIndex >= nextSlots.length) {
      setSelectedSlotIndex(0);
    }
  }

  function handleAssignPhoto(photoId: Photo['id']) {
    const nextSlots = replaceSlotPhoto(params.slots, selectedSlotIndex, photoId);
    updateParams({ ...params, slots: nextSlots });
  }

  function handleAdjustSlot(patch: {
    scaleDelta?: number;
    offsetXDelta?: number;
    offsetYDelta?: number;
  }) {
    const nextSlots = params.slots.map((slot) => {
      if (slot.slotIndex !== selectedSlotIndex) return slot;
      return {
        ...slot,
        scale: Math.min(
          4,
          Math.max(1, Math.round((slot.scale + (patch.scaleDelta ?? 0)) * 10) / 10),
        ),
        offsetX: Math.min(
          1,
          Math.max(-1, Math.round((slot.offsetX + (patch.offsetXDelta ?? 0)) * 10) / 10),
        ),
        offsetY: Math.min(
          1,
          Math.max(-1, Math.round((slot.offsetY + (patch.offsetYDelta ?? 0)) * 10) / 10),
        ),
      };
    });
    updateParams({ ...params, slots: nextSlots });
  }

  function handleSwapWithNext() {
    if (params.slots.length < 2) return;
    const nextIndex = (selectedSlotIndex + 1) % params.slots.length;
    const nextSlots = swapCollageSlots(params.slots, selectedSlotIndex, nextIndex);
    updateParams({ ...params, slots: nextSlots });
    setSelectedSlotIndex(nextIndex);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await collageProjectRepo.save({ params });
      Alert.alert('Saved', 'Collage project saved.');
    } catch (error) {
      Alert.alert(
        'Save failed',
        error instanceof Error ? error.message : 'Unable to save collage.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={[styles.container, { gap: space[3] }]}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={[typography.button, { color: colors.accent }]}>Close</Text>
          </Pressable>
          <View style={[styles.row, { gap: space[2] }]}>
            <Pressable
              disabled={!canUndo(history)}
              onPress={() => setHistory(undoHistory)}
              style={[
                styles.pillBtn,
                { opacity: canUndo(history) ? 1 : 0.4, borderColor: colors.border },
              ]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>Undo</Text>
            </Pressable>
            <Pressable
              disabled={!canRedo(history)}
              onPress={() => setHistory(redoHistory)}
              style={[
                styles.pillBtn,
                { opacity: canRedo(history) ? 1 : 0.4, borderColor: colors.border },
              ]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>Redo</Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => void handleSave()}
              style={[
                styles.pillBtn,
                { backgroundColor: colors.accent, borderColor: colors.accent },
              ]}
            >
              <Text style={[typography.caption, { color: '#FFFFFF' }]}>
                {saving ? 'Saving…' : 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[styles.canvasWrap, { borderRadius: radius.card, borderColor: colors.border }]}
        >
          <SkiaCollageCanvas
            params={params}
            photoUris={photoUris}
            width={canvasWidth}
            height={canvasHeight}
          />
        </View>

        <ScrollView style={styles.controls} contentContainerStyle={{ gap: space[3] }}>
          <View style={{ gap: space[1] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>LAYOUT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space[2] }}
            >
              {COLLAGE_LAYOUTS.map((layout) => (
                <Pressable
                  key={layout.id}
                  onPress={() => handleLayoutChange(layout.id)}
                  style={[
                    styles.pillBtn,
                    {
                      borderColor: params.layoutId === layout.id ? colors.accent : colors.border,
                      backgroundColor:
                        params.layoutId === layout.id ? colors.accent : colors.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      { color: params.layoutId === layout.id ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {layout.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={{ gap: space[1] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              SLOT {selectedSlotIndex + 1} CONTROLS
            </Text>
            <View style={[styles.row, { flexWrap: 'wrap', gap: space[2] }]}>
              {params.slots.map((slot) => (
                <Pressable
                  key={slot.slotIndex}
                  onPress={() => setSelectedSlotIndex(slot.slotIndex)}
                  style={[
                    styles.pillBtn,
                    {
                      borderColor:
                        selectedSlotIndex === slot.slotIndex ? colors.accent : colors.border,
                      backgroundColor:
                        selectedSlotIndex === slot.slotIndex ? colors.accent : colors.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      {
                        color:
                          selectedSlotIndex === slot.slotIndex ? '#FFFFFF' : colors.textPrimary,
                      },
                    ]}
                  >
                    Slot {slot.slotIndex + 1}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={handlePickFromGallery}
                style={[
                  styles.pillBtn,
                  { borderColor: colors.accent, backgroundColor: colors.accent },
                ]}
              >
                <Text style={[typography.caption, { color: colors.accentContrast }]}>
                  + Add Image
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSwapWithNext}
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Swap Next</Text>
              </Pressable>
              <Pressable
                onPress={() => handleAdjustSlot({ scaleDelta: 0.2 })}
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Zoom +</Text>
              </Pressable>
              <Pressable
                onPress={() => handleAdjustSlot({ scaleDelta: -0.2 })}
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Zoom -</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ gap: space[1] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              SPACING ({params.spacing}px) & BORDER ({params.borderWidth}px)
            </Text>
            <View style={[styles.row, { gap: space[2] }]}>
              <Pressable
                onPress={() =>
                  updateParams({ ...params, spacing: Math.max(0, params.spacing - 4) })
                }
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Spacing -</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  updateParams({ ...params, spacing: Math.min(32, params.spacing + 4) })
                }
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Spacing +</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  updateParams({ ...params, borderWidth: Math.max(0, params.borderWidth - 4) })
                }
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Border -</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  updateParams({ ...params, borderWidth: Math.min(24, params.borderWidth + 4) })
                }
                style={[
                  styles.pillBtn,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>Border +</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ gap: space[1] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>BACKGROUND</Text>
            <View style={[styles.row, { gap: space[2] }]}>
              {BG_COLORS.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => updateParams({ ...params, backgroundColor: hex })}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: hex,
                      borderColor: params.backgroundColor === hex ? colors.accent : colors.border,
                    },
                  ]}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: space[1] }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              ASSIGN PHOTO TO SLOT {selectedSlotIndex + 1} ({availablePhotos.length} available)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space[2] }}
            >
              {availablePhotos.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => handleAssignPhoto(p.id)}
                  style={[
                    styles.pillBtn,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    {p.assignedLocalDate}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  pillBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  canvasWrap: { overflow: 'hidden', borderWidth: 1, alignSelf: 'center' },
  controls: { flex: 1 },
  colorSwatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
});
