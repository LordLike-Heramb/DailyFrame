import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { GhostOverlay } from '@/design-system/components/GhostOverlay';
import { friendlyMessage } from '@/shared/friendlyMessage';
import { isDateInCollection } from '@/domain/calendar/collectionDates';
import { todayInTimezone } from '@/domain/value-objects/LocalDate';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePersistence } from '@/data/PersistenceProvider';
import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';
import type { Collection } from '@/domain/entities/Collection';
import { asCollectionId } from '@/domain/value-objects/Id';
import { CameraControls } from '@/platform/camera/CameraControls';
import {
  resolveCameraLifecycleStatus,
  toggleCameraPosition,
  useAppActiveState,
} from '@/platform/camera/CameraProvider';
import {
  capturePhotoWithOutput,
  clampExposure,
  clampZoom,
  resolveFlashMode,
} from '@/platform/camera/CameraService';
import { CapturePersistenceService } from '@/platform/camera/CapturePersistenceService';
import type { CameraFlashMode, CameraPosition, CameraSessionError } from '@/platform/camera/types';
import {
  extractCameraCapabilities,
  useVisionCameraDevice,
  useVisionCameraPermission,
  useVisionPhotoOutput,
  VisionCameraView,
} from '@/platform/camera/VisionCameraAdapter';

const FLASH_CYCLE: readonly CameraFlashMode[] = ['off', 'on', 'auto'];

export default function CameraScreen() {
  const { collectionId: rawCollectionId } = useLocalSearchParams<{ collectionId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const isAppActive = useAppActiveState();
  const { colors, preferences, space, typography } = useThemeTokens();
  const persistence = usePersistence();

  const permission = useVisionCameraPermission();
  const [position, setPosition] = useState<CameraPosition>('back');
  const device = useVisionCameraDevice(position);
  const photoOutput = useVisionPhotoOutput();
  const capabilities = useMemo(() => extractCameraCapabilities(device), [device]);

  const [flashMode, setFlashMode] = useState<CameraFlashMode>(preferences?.defaultFlash ?? 'off');
  const [zoom, setZoom] = useState<number>(1);
  const [exposure, setExposure] = useState<number>(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [sessionError, setSessionError] = useState<CameraSessionError | null>(null);
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);
  const [capturedCount, setCapturedCount] = useState<number>(0);

  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(
    typeof rawCollectionId === 'string' && rawCollectionId.length > 0 ? rawCollectionId : null,
  );
  const isLockedToCollection = Boolean(rawCollectionId);

  const [isStarted, setIsStarted] = useState(false);
  const captureInFlightRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function loadCollections() {
      if (!persistence.isReady) return;
      const list = await persistence.collectionRepo.listWithStats();
      if (cancelled) return;
      setCollections(list);
      if (rawCollectionId) {
        const matched = list.find((c) => c.id === rawCollectionId);
        setSelectedCollectionId(matched ? matched.id : null);
      } else if (!selectedCollectionId && list[0]) {
        setSelectedCollectionId(list[0].id);
      }
    }
    void loadCollections();
    return () => {
      cancelled = true;
    };
  }, [persistence.isReady, persistence.collectionRepo, rawCollectionId, selectedCollectionId]);

  const effectiveZoom = clampZoom(zoom, capabilities);
  const effectiveExposure = clampExposure(exposure, capabilities);
  const effectiveFlash = resolveFlashMode(flashMode, capabilities);

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) ?? null,
    [collections, selectedCollectionId],
  );

  const lifecycleStatus = resolveCameraLifecycleStatus({
    isFocused,
    isAppActive,
    hasPermission: permission.hasPermission,
    canRequestPermission: permission.canRequestPermission,
    hasDevice: Boolean(device),
    error: sessionError,
  });

  const isCameraActive = lifecycleStatus === 'ready';

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else if (selectedCollection) {
      router.replace(`/collections/${selectedCollection.id}`);
    } else {
      router.replace('/(tabs)');
    }
  }, [router, selectedCollection]);

  const handleCapture = useCallback(async () => {
    if (
      captureInFlightRef.current ||
      !isCameraActive ||
      !isStarted ||
      !selectedCollection ||
      !persistence.isReady
    ) {
      return;
    }

    const captureDate = todayInTimezone(selectedCollection.timezoneId);
    if (!isDateInCollection(selectedCollection, captureDate)) {
      setCaptureFeedback(`Today is not one of the dates in ${selectedCollection.name}`);
      return;
    }

    captureInFlightRef.current = true;
    setIsCapturing(true);
    setCaptureFeedback(null);

    try {
      const effectiveFlash = resolveFlashMode(flashMode, capabilities);
      const captured = await capturePhotoWithOutput(photoOutput, effectiveFlash);
      const persistenceService = new CapturePersistenceService(persistence.photoImportService);
      const result = await persistenceService.persistCapture({
        capture: captured,
        collection: selectedCollection,
      });

      setCapturedCount((count) => count + 1);
      setCaptureFeedback(
        result.deduplicated
          ? `Already in ${selectedCollection.name}`
          : `Saved to ${selectedCollection.name}`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? friendlyMessage(error.message) : 'Failed to capture photo.';
      setCaptureFeedback(message);
    } finally {
      captureInFlightRef.current = false;
      setIsCapturing(false);
    }
  }, [
    isCameraActive,
    isStarted,
    selectedCollection,
    persistence.isReady,
    persistence.photoImportService,
    flashMode,
    capabilities,
    photoOutput,
  ]);

  const handleCycleFlash = useCallback(() => {
    if (!capabilities.hasFlash) return;
    setFlashMode((current) => {
      const idx = FLASH_CYCLE.indexOf(current);
      return FLASH_CYCLE[(idx + 1) % FLASH_CYCLE.length] ?? 'off';
    });
  }, [capabilities.hasFlash]);

  const handleZoomStep = useCallback(
    (delta: number) => {
      setZoom((prev) => clampZoom(Number((prev + delta).toFixed(1)), capabilities));
    },
    [capabilities],
  );

  const handleExposureStep = useCallback(
    (delta: number) => {
      setExposure((prev) => clampExposure(Number((prev + delta).toFixed(1)), capabilities));
    },
    [capabilities],
  );

  const handleFlip = useCallback(() => {
    setPosition((prev) => toggleCameraPosition(prev));
    setZoom(1);
    setExposure(0);
  }, []);

  if (lifecycleStatus === 'permission-required' || lifecycleStatus === 'permission-denied') {
    return (
      <View
        style={[
          styles.centeredState,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + space[6],
            paddingBottom: insets.bottom + space[6],
            paddingHorizontal: space[6],
          },
        ]}
      >
        <Text style={[typography.heading2, { color: colors.textPrimary, textAlign: 'center' }]}>
          Camera access needed
        </Text>
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, textAlign: 'center', marginTop: space[2] },
          ]}
        >
          {lifecycleStatus === 'permission-required'
            ? 'DailyFrame needs camera access to capture photos directly into your collections.'
            : 'Camera permission was denied. Enable camera access in system settings to continue.'}
        </Text>
        <View style={{ marginTop: space[6], gap: space[3], width: '100%' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              lifecycleStatus === 'permission-required'
                ? 'Grant camera permission'
                : 'Open system settings'
            }
            onPress={() => {
              if (lifecycleStatus === 'permission-required') {
                void permission.requestPermission();
              } else {
                void permission.openSettings();
              }
            }}
            style={[styles.primaryButton, { backgroundColor: colors.accent }]}
          >
            <Text style={[typography.button, { color: colors.accentContrast }]}>
              {lifecycleStatus === 'permission-required' ? 'Allow Camera' : 'Open Settings'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleClose}
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[typography.button, { color: colors.textPrimary }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (lifecycleStatus === 'unavailable' || lifecycleStatus === 'error') {
    return (
      <View
        style={[
          styles.centeredState,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + space[6],
            paddingBottom: insets.bottom + space[6],
            paddingHorizontal: space[6],
          },
        ]}
      >
        <Text style={[typography.heading2, { color: colors.textPrimary, textAlign: 'center' }]}>
          {lifecycleStatus === 'unavailable' ? 'Camera unavailable' : 'Camera error'}
        </Text>
        <Text
          style={[
            typography.body,
            { color: colors.textSecondary, textAlign: 'center', marginTop: space[2] },
          ]}
        >
          {sessionError?.message ?? 'No compatible camera hardware was found on this device.'}
        </Text>
        <View style={{ marginTop: space[6], gap: space[3], width: '100%' }}>
          {sessionError?.recoverable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry camera"
              onPress={() => setSessionError(null)}
              style={[styles.primaryButton, { backgroundColor: colors.accent }]}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>Retry</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleClose}
            style={[styles.secondaryButton, { borderColor: colors.border }]}
          >
            <Text style={[typography.button, { color: colors.textPrimary }]}>Close</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {device ? (
        <>
          <VisionCameraView
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={isCameraActive}
            outputs={[photoOutput]}
            onStarted={() => setIsStarted(true)}
            onStopped={() => setIsStarted(false)}
            zoom={isStarted ? effectiveZoom : undefined}
            exposure={isStarted && capabilities.supportsExposure ? effectiveExposure : undefined}
            onError={(err) => {
              // Transient: a control was applied while the session was stopping.
              if (err.message.includes('Camera is not active')) return;
              setSessionError({
                code: 'CAMERA_ERROR',
                message: friendlyMessage(err.message),
                recoverable: true,
              });
            }}
          />
          {selectedCollection ? (
            <GhostOverlay key={selectedCollection.id} collectionId={selectedCollection.id} />
          ) : null}
        </>
      ) : null}

      {/* Top bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + space[2],
            paddingHorizontal: space[4],
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close camera"
          onPress={handleClose}
          style={[styles.topPill, { backgroundColor: colors.overlay }]}
        >
          <Text style={[typography.button, { color: colors.accentContrast }]}>
            {capturedCount > 0 ? `Done (${capturedCount})` : 'Close'}
          </Text>
        </Pressable>

        {selectedCollection ? (
          <View style={[styles.topPill, { backgroundColor: colors.overlay }]}>
            <Text style={[typography.caption, { color: colors.accentContrast }]}>
              {selectedCollection.name}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Collection picker when opened globally */}
      {!isLockedToCollection && collections.length > 0 ? (
        <View style={[styles.collectionBar, { top: insets.top + 60 }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: space[4], gap: space[2] }}
          >
            {collections.map((col) => {
              const active = col.id === selectedCollectionId;
              return (
                <Pressable
                  key={col.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select collection ${col.name}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedCollectionId(asCollectionId(col.id))}
                  style={[
                    styles.collectionChip,
                    {
                      backgroundColor: active ? colors.accent : colors.overlay,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text style={[typography.caption, { color: colors.accentContrast }]}>
                    {col.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Bottom controls & feedback */}
      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: insets.bottom + space[4],
          },
        ]}
      >
        {captureFeedback ? (
          <View
            style={[
              styles.feedbackBanner,
              { backgroundColor: colors.overlay, marginBottom: space[3] },
            ]}
          >
            <Text style={[typography.bodySmall, { color: colors.accentContrast }]}>
              {captureFeedback}
            </Text>
          </View>
        ) : !selectedCollection ? (
          <View
            style={[
              styles.feedbackBanner,
              { backgroundColor: colors.overlay, marginBottom: space[3] },
            ]}
          >
            <Text style={[typography.bodySmall, { color: colors.accentContrast }]}>
              Create a collection first to save captured photos.
            </Text>
          </View>
        ) : null}

        <CameraControls
          capabilities={capabilities}
          position={position}
          flashMode={effectiveFlash}
          zoom={effectiveZoom}
          exposure={effectiveExposure}
          isCapturing={isCapturing}
          canCapture={isCameraActive && Boolean(selectedCollection)}
          onCapture={() => void handleCapture()}
          onFlip={handleFlip}
          onCycleFlash={handleCycleFlash}
          onZoomStep={handleZoomStep}
          onExposureStep={handleExposureStep}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topPill: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  collectionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  collectionChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  feedbackBanner: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
