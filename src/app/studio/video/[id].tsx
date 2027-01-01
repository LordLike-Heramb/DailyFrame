import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePersistence } from '@/data/PersistenceProvider';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Photo } from '@/domain/entities/Photo';
import { buildTimelineManifest } from '@/domain/studio/video/TimelineBuilder';
import type { VideoProject, VideoProjectItem } from '@/domain/studio/video/VideoProject';
import type { PhotoId } from '@/domain/value-objects/Id';
import { NativeVideoRendererAdapter } from '@/platform/studio/video/NativeVideoRendererAdapter';
import { VideoExportService } from '@/platform/studio/video/VideoExportService';

export default function VideoProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isReady, photoRepo, photoStorage, videoProjectRepo } = usePersistence();
  const { colors, radius, space, typography } = useThemeTokens();

  const [project, setProject] = useState<VideoProject | null>(null);
  const [items, setItems] = useState<VideoProjectItem[]>([]);
  const [photosById, setPhotosById] = useState<Map<PhotoId, Photo>>(new Map());
  const [sourceUrisByPhotoId, setSourceUrisByPhotoId] = useState<Map<PhotoId, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [rendererSupported, setRendererSupported] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedFileUri, setExportedFileUri] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const rendererAdapter = useMemo(() => new NativeVideoRendererAdapter(), []);
  const exportService = useMemo(
    () => new VideoExportService(photoRepo, videoProjectRepo, rendererAdapter),
    [photoRepo, videoProjectRepo, rendererAdapter],
  );

  useEffect(() => {
    void rendererAdapter.isSupported().then(setRendererSupported);
  }, [rendererAdapter]);

  const loadProject = useCallback(async () => {
    if (!isReady || !id) {
      return;
    }
    try {
      const loaded = await videoProjectRepo.findById(id);
      const loadedItems = await videoProjectRepo.listItems(id);
      const photoMap = new Map<PhotoId, Photo>();
      const uriMap = new Map<PhotoId, string>();

      for (const item of loadedItems) {
        const photo = await photoRepo.findById(item.photoId);
        if (photo) {
          photoMap.set(photo.id, photo);
          const asset = await photoRepo.findMediaAssetById(photo.originalAssetId);
          if (asset) {
            uriMap.set(photo.id, photoStorage.resolveRelativePath(asset.relativePath));
          }
        }
      }

      setProject(loaded);
      setItems(loadedItems);
      setPhotosById(photoMap);
      setSourceUrisByPhotoId(uriMap);
    } finally {
      setLoading(false);
    }
  }, [isReady, id, photoRepo, photoStorage, videoProjectRepo]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  const manifest = useMemo(() => {
    if (!project) {
      return null;
    }
    return buildTimelineManifest({
      project,
      items,
      photosById,
      sourceUrisByPhotoId,
    });
  }, [project, items, photosById, sourceUrisByPhotoId]);

  const handleToggleExclude = async (item: VideoProjectItem) => {
    if (!project) {
      return;
    }
    await videoProjectRepo.setItemExcluded(project.id, item.photoId, !item.excluded);
    await loadProject();
  };

  const handleExport = async () => {
    if (!manifest || isExporting || !rendererSupported) {
      return;
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsExporting(true);
    setExportProgress(0);
    setExportError(null);

    try {
      const result = await exportService.exportVideo(
        manifest,
        (p) => setExportProgress(p.progress),
        controller.signal,
      );
      setExportedFileUri(result.fileUri);
      await loadProject();
    } catch (error) {
      if (!controller.signal.aborted) {
        setExportError(error instanceof Error ? error.message : 'Export failed');
      }
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleShare = async () => {
    if (!exportedFileUri) {
      return;
    }
    try {
      await exportService.shareVideo(exportedFileUri);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Sharing failed');
    }
  };

  const handleDelete = () => {
    if (!project) {
      return;
    }
    Alert.alert(
      'Delete Video Project',
      `Delete "${project.name}"? Original photos will remain untouched.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await videoProjectRepo.delete(project.id);
            router.replace('/(tabs)/studio');
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <ScreenContainer>
        <Text style={[typography.body, { color: colors.textSecondary }]}>Loading project...</Text>
      </ScreenContainer>
    );
  }

  if (!project || !manifest) {
    return (
      <ScreenContainer>
        <View style={{ gap: space[3] }}>
          <Text style={[typography.heading1, { color: colors.textPrimary }]}>
            Project Not Found
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.button,
              { backgroundColor: colors.accent, borderRadius: radius.control },
            ]}
          >
            <Text style={[typography.button, { color: '#FFFFFF' }]}>Back</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const totalSeconds = (manifest.totalDurationMs / 1000).toFixed(1);
  const activeCount = items.filter((i) => !i.excluded).length;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ gap: space[4], paddingBottom: space[6] }}>
        <View style={{ gap: space[1] }}>
          <Text style={[typography.display, { color: colors.textPrimary }]}>{project.name}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {project.projectType === 'chronological' ? 'Chronological' : 'Highlight'} ·{' '}
            {project.config.aspectRatio} · {project.config.resolution} · {totalSeconds}s total
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.card,
              padding: space[3],
              gap: space[2],
            },
          ]}
        >
          <Text style={[typography.heading2, { color: colors.textPrimary }]}>Timeline Summary</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {activeCount} active photos · {manifest.segments.length} timeline segments · Transition:{' '}
            {project.config.transition.type}
          </Text>
          {!rendererSupported ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Native video rendering is unavailable in this runtime. Build a native development
              client to export MP4s.
            </Text>
          ) : null}
          {isExporting ? (
            <View style={{ gap: space[2] }}>
              <Text style={[typography.caption, { color: colors.accent }]}>
                Exporting... {Math.round(exportProgress * 100)}%
              </Text>
              <Pressable
                onPress={handleCancelExport}
                style={[
                  styles.smallButton,
                  { borderColor: colors.border, borderWidth: 1, borderRadius: radius.control },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>
                  Cancel Export
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: space[2] }}>
              <Pressable
                onPress={handleExport}
                disabled={!rendererSupported || activeCount === 0}
                style={[
                  styles.button,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.control,
                    opacity: !rendererSupported || activeCount === 0 ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={[typography.button, { color: '#FFFFFF' }]}>Export MP4</Text>
              </Pressable>
              {exportedFileUri ? (
                <Pressable
                  onPress={handleShare}
                  style={[
                    styles.button,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text style={[typography.button, { color: colors.textPrimary }]}>
                    Share Video
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
          {exportError ? (
            <Text style={[typography.caption, { color: colors.danger }]}>{exportError}</Text>
          ) : null}
        </View>

        <View style={{ gap: space[2] }}>
          <Text style={[typography.heading2, { color: colors.textPrimary }]}>
            Photos ({activeCount}/{items.length})
          </Text>
          {items.map((item) => {
            const photo = photosById.get(item.photoId);
            const uri = sourceUrisByPhotoId.get(item.photoId);
            return (
              <View
                key={item.id}
                style={[
                  styles.itemRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.card,
                    padding: space[2],
                    opacity: item.excluded ? 0.5 : 1,
                  },
                ]}
              >
                {uri ? (
                  <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, { backgroundColor: colors.border }]} />
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[typography.body, { color: colors.textPrimary }]}>
                    {photo?.assignedLocalDate ?? 'Unknown date'}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {(item.durationMs / 1000).toFixed(1)}s
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleToggleExclude(item)}
                  style={[
                    styles.smallButton,
                    {
                      borderColor: colors.border,
                      borderWidth: 1,
                      borderRadius: radius.control,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.textPrimary }]}>
                    {item.excluded ? 'Restore' : 'Exclude'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={handleDelete}
          style={[
            styles.button,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.control,
            },
          ]}
        >
          <Text style={[typography.button, { color: colors.textPrimary }]}>Delete Project</Text>
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  itemRow: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 6,
  },
  smallButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  button: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});
