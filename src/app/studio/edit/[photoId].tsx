import { useLocalSearchParams, useRouter } from 'expo-router';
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
import type { MediaAsset, Photo } from '@/domain/entities/Photo';
import {
  DEFAULT_EDIT_PARAMETERS,
  type AspectRatioPreset,
  type EditParameters,
  type FilterPresetId,
} from '@/domain/studio/EditProject';
import { computeCropForAspectRatio, FILTER_PRESETS } from '@/domain/studio/FilterPresets';
import {
  canRedo,
  canUndo,
  createHistoryStack,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
  type HistoryStack,
} from '@/domain/studio/HistoryStack';
import { asPhotoId } from '@/domain/value-objects/Id';
import { SkiaPhotoCanvas } from '@/platform/studio/SkiaPhotoCanvas';

type EditorTab = 'crop' | 'adjust' | 'filters';

const ASPECT_RATIOS: readonly AspectRatioPreset[] = ['original', '1:1', '4:5', '16:9', '3:4'];

export default function PhotoEditorScreen() {
  const { photoId } = useLocalSearchParams<{ photoId: string }>();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { colors, radius, space, typography } = useThemeTokens();
  const { isReady, photoRepo, photoStorage, editProjectRepo } = usePersistence();

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [history, setHistory] = useState<HistoryStack<EditParameters>>(() =>
    createHistoryStack(DEFAULT_EDIT_PARAMETERS),
  );
  const [activeTab, setActiveTab] = useState<EditorTab>('adjust');
  const [showOriginal, setShowOriginal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isReady || !photoId) return;
    let cancelled = false;

    async function load() {
      const id = asPhotoId(photoId);
      const p = await photoRepo.findById(id);
      if (cancelled || !p) {
        if (!cancelled) setLoading(false);
        return;
      }
      const [a, existingProject] = await Promise.all([
        photoRepo.findMediaAssetById(p.originalAssetId),
        editProjectRepo.findByPhotoId(id),
      ]);
      if (cancelled) return;
      setPhoto(p);
      setAsset(a);
      if (existingProject) {
        setHistory(createHistoryStack(existingProject.params));
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [editProjectRepo, isReady, photoId, photoRepo]);

  const params = history.present;
  const canvasSize = Math.max(240, screenWidth - space[4] * 2);

  function updateParams(patch: Partial<EditParameters>) {
    setHistory((prev) => pushHistory(prev, { ...prev.present, ...patch }));
  }

  function handleRotate() {
    const next = ((params.rotationDegrees + 90) % 360) as 0 | 90 | 180 | 270;
    updateParams({ rotationDegrees: next });
  }

  function handleAspectRatio(preset: AspectRatioPreset) {
    const w = photo?.width ?? asset?.width ?? 1000;
    const h = photo?.height ?? asset?.height ?? 1000;
    const cropRect = computeCropForAspectRatio(preset, w, h);
    updateParams({ aspectRatio: preset, cropRect });
  }

  function handleStepAdjust(
    key: 'brightness' | 'contrast' | 'saturation' | 'filterIntensity',
    delta: number,
  ) {
    const current = params[key];
    const next = Math.round((current + delta) * 100) / 100;
    updateParams({ [key]: next });
  }

  async function handleSave() {
    if (!photo) return;
    setSaving(true);
    try {
      await editProjectRepo.saveForPhoto(photo.id, params);
      Alert.alert('Saved', 'Edit session saved non-destructively.');
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : 'Unable to save edits.');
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

  if (!photo || !asset) {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>Photo not found.</Text>
        </View>
      </ScreenContainer>
    );
  }

  const imageUri = photoStorage.resolveRelativePath(asset.relativePath);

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
              onPress={() => setHistory((prev) => resetHistory(prev, DEFAULT_EDIT_PARAMETERS))}
              style={[styles.pillBtn, { borderColor: colors.border }]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>Reset</Text>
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
          style={[
            styles.canvasWrap,
            {
              width: canvasSize,
              height: canvasSize,
              borderRadius: radius.card,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <SkiaPhotoCanvas
            uri={imageUri}
            params={params}
            width={canvasSize}
            height={canvasSize}
            showOriginal={showOriginal}
          />
          <Pressable
            onPressIn={() => setShowOriginal(true)}
            onPressOut={() => setShowOriginal(false)}
            style={[
              styles.compareBadge,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              {showOriginal ? 'Original' : 'Hold to Compare'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.tabRow, { gap: space[2] }]}>
          {(['crop', 'adjust', 'filters'] as const).map((tab) => (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: activeTab === tab ? colors.accent : colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.control,
                },
              ]}
            >
              <Text
                style={[
                  typography.button,
                  { color: activeTab === tab ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {tab.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView style={styles.controls} contentContainerStyle={{ gap: space[3] }}>
          {activeTab === 'crop' && (
            <View style={{ gap: space[3] }}>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Text style={[typography.body, { color: colors.textPrimary }]}>
                  Rotation: {params.rotationDegrees}°
                </Text>
                <Pressable
                  onPress={handleRotate}
                  style={[
                    styles.pillBtn,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                >
                  <Text style={[typography.button, { color: colors.textPrimary }]}>Rotate 90°</Text>
                </Pressable>
              </View>
              <View style={[styles.row, { flexWrap: 'wrap', gap: space[2] }]}>
                {ASPECT_RATIOS.map((ratio) => (
                  <Pressable
                    key={ratio}
                    onPress={() => handleAspectRatio(ratio)}
                    style={[
                      styles.pillBtn,
                      {
                        borderColor: params.aspectRatio === ratio ? colors.accent : colors.border,
                        backgroundColor:
                          params.aspectRatio === ratio ? colors.accent : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        { color: params.aspectRatio === ratio ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {ratio}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {activeTab === 'adjust' && (
            <View style={{ gap: space[3] }}>
              {(
                [
                  { key: 'brightness', label: 'Brightness', step: 0.1 },
                  { key: 'contrast', label: 'Contrast', step: 0.1 },
                  { key: 'saturation', label: 'Saturation', step: 0.1 },
                ] as const
              ).map((item) => (
                <View key={item.key} style={[styles.row, { justifyContent: 'space-between' }]}>
                  <Text style={[typography.body, { color: colors.textPrimary }]}>
                    {item.label}: {params[item.key].toFixed(1)}
                  </Text>
                  <View style={[styles.row, { gap: space[2] }]}>
                    <Pressable
                      onPress={() => handleStepAdjust(item.key, -item.step)}
                      style={[
                        styles.pillBtn,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Text style={[typography.button, { color: colors.textPrimary }]}>-</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleStepAdjust(item.key, item.step)}
                      style={[
                        styles.pillBtn,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Text style={[typography.button, { color: colors.textPrimary }]}>+</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          {activeTab === 'filters' && (
            <View style={{ gap: space[3] }}>
              <View style={[styles.row, { flexWrap: 'wrap', gap: space[2] }]}>
                {FILTER_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.id}
                    onPress={() => updateParams({ filterPreset: preset.id as FilterPresetId })}
                    style={[
                      styles.pillBtn,
                      {
                        borderColor:
                          params.filterPreset === preset.id ? colors.accent : colors.border,
                        backgroundColor:
                          params.filterPreset === preset.id ? colors.accent : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        {
                          color: params.filterPreset === preset.id ? '#FFFFFF' : colors.textPrimary,
                        },
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {params.filterPreset !== 'none' && (
                <View style={[styles.row, { justifyContent: 'space-between' }]}>
                  <Text style={[typography.body, { color: colors.textPrimary }]}>
                    Intensity: {Math.round(params.filterIntensity * 100)}%
                  </Text>
                  <View style={[styles.row, { gap: space[2] }]}>
                    <Pressable
                      onPress={() => handleStepAdjust('filterIntensity', -0.1)}
                      style={[
                        styles.pillBtn,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Text style={[typography.button, { color: colors.textPrimary }]}>-</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleStepAdjust('filterIntensity', 0.1)}
                      style={[
                        styles.pillBtn,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Text style={[typography.button, { color: colors.textPrimary }]}>+</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}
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
  canvasWrap: { overflow: 'hidden', borderWidth: 1, position: 'relative', alignSelf: 'center' },
  compareBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  tabRow: { flexDirection: 'row' },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderWidth: 1 },
  controls: { flex: 1 },
});
