import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PhotoNote } from '@/design-system/components/PhotoNote';
import { ZoomViewer } from '@/design-system/components/ZoomViewer';
import { usePersistence } from '@/data/PersistenceProvider';
import { PlaceholderState } from '@/design-system/components/PlaceholderState';
import { ScreenContainer } from '@/design-system/components/ScreenContainer';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Collection } from '@/domain/entities/Collection';
import type { MediaAsset, Photo } from '@/domain/entities/Photo';
import { asPhotoId } from '@/domain/value-objects/Id';

export default function PhotoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, radius, space, touchTarget, typography } = useThemeTokens();
  const { isReady, collectionRepo, photoRepo, photoStorage } = usePersistence();

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [collection, setCollection] = useState<Collection | null>(null);
  const [siblings, setSiblings] = useState<Photo[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isReady || !id) return;
    let cancelled = false;

    async function fetchPhoto() {
      const p = await photoRepo.findById(asPhotoId(id));
      if (cancelled) return;
      if (!p) {
        setPhoto(null);
        setLoading(false);
        return;
      }
      setPhoto(p);
      const [a, c, list] = await Promise.all([
        photoRepo.findMediaAssetById(p.originalAssetId),
        collectionRepo.findById(p.collectionId),
        photoRepo.listByCollection(p.collectionId),
      ]);
      if (cancelled) return;
      setAsset(a);
      setCollection(c);
      setSiblings(list);
      setLoading(false);
    }

    void fetchPhoto();
    return () => {
      cancelled = true;
    };
  }, [collectionRepo, id, isReady, photoRepo]);

  const currentIndex = photo ? siblings.findIndex((s) => s.id === photo.id) : -1;
  const prevPhoto = currentIndex > 0 ? siblings[currentIndex - 1] : undefined;
  const nextPhoto =
    currentIndex >= 0 && currentIndex < siblings.length - 1
      ? siblings[currentIndex + 1]
      : undefined;

  async function handleSetCover() {
    if (!collection || !photo) return;
    await collectionRepo.setCoverPhoto(collection.id, photo.id);
    Alert.alert('Cover updated', 'This photograph is now the collection cover.');
  }

  function confirmDelete() {
    if (!photo) return;
    Alert.alert('Remove photograph', 'Remove this photograph from the collection?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const { deletedAssetRelativePath } = await photoRepo.deletePhoto(photo.id);
            if (deletedAssetRelativePath) {
              await photoStorage
                .deleteOriginalByRelativePath(deletedAssetRelativePath)
                .catch(() => undefined);
            }
            router.back();
          })();
        },
      },
    ]);
  }

  return (
    <ScreenContainer>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.container, { gap: space[3] }]}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.navBtn}>
            <Text style={[typography.button, { color: colors.accent }]}>Back</Text>
          </Pressable>
          {photo ? (
            <View style={[styles.topActions, { gap: space[2] }]}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/studio/edit/[photoId]', params: { photoId: photo.id } })
                }
                style={styles.navBtn}
              >
                <Text style={[typography.button, { color: colors.accent }]}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => void handleSetCover()} style={styles.navBtn}>
                <Text style={[typography.button, { color: colors.accent }]}>Set Cover</Text>
              </Pressable>
              <Pressable onPress={confirmDelete} style={styles.navBtn}>
                <Text style={[typography.button, { color: colors.danger }]}>Remove</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : !photo || !asset ? (
          <PlaceholderState
            badge="Not found"
            title="Photograph unavailable"
            description="This photograph could not be found."
          />
        ) : (
          <>
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel="View full screen"
              onPress={() => setZoomed(true)}
              style={[
                styles.viewer,
                { backgroundColor: colors.surfaceMuted, borderRadius: radius.card },
              ]}
            >
              <Image
                source={{ uri: photoStorage.resolveRelativePath(asset.relativePath) }}
                style={styles.fullImage}
                contentFit="contain"
              />
            </Pressable>
            {zoomed ? (
              <ZoomViewer
                uri={photoStorage.resolveRelativePath(asset.relativePath)}
                onClose={() => setZoomed(false)}
              />
            ) : null}

            <View
              style={[
                styles.metaCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.card,
                  padding: space[4],
                  gap: space[1],
                },
              ]}
            >
              <Text style={[typography.heading3, { color: colors.textPrimary }]}>
                {collection?.name ?? 'Collection'}
              </Text>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                Assigned date: {photo.assignedLocalDate}
              </Text>
              <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                Captured: {photo.capturedAtUtc ?? 'Not available'}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Source: {photo.importSource}
                {photo.width && photo.height ? ` · ${photo.width}×${photo.height}` : ''}
              </Text>
            </View>

            <PhotoNote key={photo.id} photoId={photo.id} />

            <View style={[styles.pagerRow, { gap: space[3] }]}>
              <Pressable
                disabled={!prevPhoto}
                onPress={() => prevPhoto && router.replace(`/photos/${prevPhoto.id}`)}
                style={[
                  styles.pagerBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    opacity: prevPhoto ? 1 : 0.4,
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>Previous</Text>
              </Pressable>
              <Pressable
                disabled={!nextPhoto}
                onPress={() => nextPhoto && router.replace(`/photos/${nextPhoto.id}`)}
                style={[
                  styles.pagerBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: radius.control,
                    minHeight: touchTarget.min,
                    opacity: nextPhoto ? 1 : 0.4,
                  },
                ]}
              >
                <Text style={[typography.button, { color: colors.textPrimary }]}>Next</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  navBtn: { paddingHorizontal: 8, paddingVertical: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  viewer: { flex: 1, minHeight: 320, overflow: 'hidden' },
  fullImage: { width: '100%', height: '100%' },
  metaCard: { borderWidth: 1 },
  pagerRow: { flexDirection: 'row' },
  pagerBtn: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
