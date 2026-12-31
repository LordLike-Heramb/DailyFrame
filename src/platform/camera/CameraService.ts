import { File } from 'expo-file-system';
import type { CameraPhotoOutput } from 'react-native-vision-camera';

import type { CameraCapabilities, CameraFlashMode, CapturedPhotoPayload } from './types';

export function clampZoom(zoom: number, capabilities: CameraCapabilities): number {
  if (zoom < capabilities.minZoom) return capabilities.minZoom;
  if (zoom > capabilities.maxZoom) return capabilities.maxZoom;
  return zoom;
}

export function clampExposure(exposure: number, capabilities: CameraCapabilities): number {
  if (!capabilities.supportsExposure) return 0;
  if (exposure < capabilities.minExposure) return capabilities.minExposure;
  if (exposure > capabilities.maxExposure) return capabilities.maxExposure;
  return exposure;
}

export function resolveFlashMode(
  requested: CameraFlashMode,
  capabilities: CameraCapabilities,
): CameraFlashMode {
  if (!capabilities.hasFlash) {
    return 'off';
  }
  return capabilities.supportedFlashModes.includes(requested) ? requested : 'off';
}

export async function capturePhotoWithOutput(
  photoOutput: Pick<CameraPhotoOutput, 'capturePhoto'>,
  flashMode: CameraFlashMode,
): Promise<CapturedPhotoPayload> {
  const photo = await photoOutput.capturePhoto({ flashMode }, {});
  const tempPath = await photo.saveToTemporaryFileAsync();
  const uri = tempPath.startsWith('file://') ? tempPath : `file://${tempPath}`;
  return {
    uri,
    width: photo.width,
    height: photo.height,
    capturedAtUtc: new Date().toISOString(),
    cleanup: async () => {
      try {
        const file = new File(uri);
        if (file.exists) {
          file.delete();
        }
      } catch {
        // Best-effort temp cleanup
      }
    },
  };
}
