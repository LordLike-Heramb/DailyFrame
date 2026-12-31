import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  type CameraDevice,
  type CameraPhotoOutput,
} from 'react-native-vision-camera';

import { createCameraPermissionState } from './CameraPermissionHandler';
import type { CameraCapabilities, CameraPermissionState, CameraPosition } from './types';

export const VisionCameraView = Camera;

export function useVisionCameraPermission(): CameraPermissionState {
  const permission = useCameraPermission();
  return createCameraPermissionState({
    status: permission.status,
    hasPermission: permission.hasPermission,
    canRequestPermission: permission.canRequestPermission,
    requestPermission: permission.requestPermission,
  });
}

export function useVisionCameraDevice(position: CameraPosition): CameraDevice | undefined {
  return useCameraDevice(position);
}

export function useVisionPhotoOutput(): CameraPhotoOutput {
  return usePhotoOutput({
    qualityPrioritization: 'quality',
  });
}

export function extractCameraCapabilities(device: CameraDevice | undefined): CameraCapabilities {
  if (!device) {
    return {
      hasFlash: false,
      supportedFlashModes: ['off'],
      minZoom: 1,
      maxZoom: 1,
      supportsFocus: false,
      supportsExposure: false,
      minExposure: 0,
      maxExposure: 0,
    };
  }

  const hasFlash = Boolean(device.hasFlash);
  const minZoom = typeof device.minZoom === 'number' && device.minZoom > 0 ? device.minZoom : 1;
  const maxZoom =
    typeof device.maxZoom === 'number' && device.maxZoom >= minZoom ? device.maxZoom : minZoom;
  const supportsFocus = Boolean(device.supportsFocusMetering);
  const minExposure = typeof device.minExposureBias === 'number' ? device.minExposureBias : 0;
  const maxExposure = typeof device.maxExposureBias === 'number' ? device.maxExposureBias : 0;
  const supportsExposure = Boolean(device.supportsExposureBias) && maxExposure > minExposure;

  return {
    hasFlash,
    supportedFlashModes: hasFlash ? ['off', 'on', 'auto'] : ['off'],
    minZoom,
    maxZoom,
    supportsFocus,
    supportsExposure,
    minExposure,
    maxExposure,
  };
}
