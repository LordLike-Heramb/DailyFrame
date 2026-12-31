import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

import type { CameraCapabilities, CameraFlashMode, CameraPosition } from './types';

export interface CameraControlsProps {
  readonly capabilities: CameraCapabilities;
  readonly position: CameraPosition;
  readonly flashMode: CameraFlashMode;
  readonly zoom: number;
  readonly exposure: number;
  readonly isCapturing: boolean;
  readonly canCapture: boolean;
  readonly onCapture: () => void;
  readonly onFlip: () => void;
  readonly onCycleFlash: () => void;
  readonly onZoomStep: (delta: number) => void;
  readonly onExposureStep: (delta: number) => void;
}

export function CameraControls({
  capabilities,
  position,
  flashMode,
  zoom,
  exposure,
  isCapturing,
  canCapture,
  onCapture,
  onFlip,
  onCycleFlash,
  onZoomStep,
  onExposureStep,
}: CameraControlsProps) {
  const { colors, space, typography } = useThemeTokens();

  return (
    <View style={[styles.container, { paddingHorizontal: space[4], gap: space[3] }]}>
      {/* Secondary hardware controls: only shown when supported */}
      <View style={styles.secondaryRow}>
        {capabilities.hasFlash ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Flash mode ${flashMode}`}
            onPress={onCycleFlash}
            style={[
              styles.pillButton,
              {
                backgroundColor: colors.overlay,
                borderColor: colors.border,
                paddingHorizontal: space[3],
                paddingVertical: space[2],
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.accentContrast }]}>
              Flash: {flashMode.toUpperCase()}
            </Text>
          </Pressable>
        ) : null}

        {capabilities.maxZoom > capabilities.minZoom ? (
          <View
            style={[
              styles.stepper,
              {
                backgroundColor: colors.overlay,
                borderColor: colors.border,
                paddingHorizontal: space[2],
                paddingVertical: space[1],
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom out"
              onPress={() => onZoomStep(-0.5)}
              style={styles.stepperButton}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>-</Text>
            </Pressable>
            <Text style={[typography.caption, { color: colors.accentContrast }]}>
              {zoom.toFixed(1)}x
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zoom in"
              onPress={() => onZoomStep(0.5)}
              style={styles.stepperButton}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>+</Text>
            </Pressable>
          </View>
        ) : null}

        {capabilities.supportsExposure ? (
          <View
            style={[
              styles.stepper,
              {
                backgroundColor: colors.overlay,
                borderColor: colors.border,
                paddingHorizontal: space[2],
                paddingVertical: space[1],
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrease exposure"
              onPress={() => onExposureStep(-0.5)}
              style={styles.stepperButton}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>EV-</Text>
            </Pressable>
            <Text style={[typography.caption, { color: colors.accentContrast }]}>
              {exposure >= 0 ? `+${exposure.toFixed(1)}` : exposure.toFixed(1)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Increase exposure"
              onPress={() => onExposureStep(0.5)}
              style={styles.stepperButton}
            >
              <Text style={[typography.button, { color: colors.accentContrast }]}>EV+</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Primary shutter row */}
      <View style={styles.primaryRow}>
        <View style={styles.sideSlot} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capture photo"
          accessibilityState={{ disabled: !canCapture || isCapturing, busy: isCapturing }}
          disabled={!canCapture || isCapturing}
          onPress={onCapture}
          style={[
            styles.shutterOuter,
            {
              borderColor: colors.accentContrast,
              opacity: !canCapture ? 0.5 : 1,
            },
          ]}
        >
          {isCapturing ? (
            <ActivityIndicator color={colors.accentContrast} />
          ) : (
            <View style={[styles.shutterInner, { backgroundColor: colors.accentContrast }]} />
          )}
        </Pressable>

        <View style={styles.sideSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Switch camera, current ${position}`}
            onPress={onFlip}
            style={[
              styles.flipButton,
              {
                backgroundColor: colors.overlay,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.accentContrast }]}>Flip</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  secondaryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillButton: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    gap: 8,
    minHeight: 36,
  },
  stepperButton: {
    minWidth: 28,
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideSlot: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  flipButton: {
    minWidth: 56,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
