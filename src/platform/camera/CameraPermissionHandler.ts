import { Linking } from 'react-native';

import type { CameraPermissionState, CameraPermissionStatus } from './types';

export interface RawPermissionSource {
  readonly status: CameraPermissionStatus;
  readonly hasPermission: boolean;
  readonly canRequestPermission: boolean;
  readonly requestPermission: () => Promise<boolean>;
}

/**
 * Normalizes platform camera permission state and provides a safe
 * settings-opening fallback when the OS denies further prompts.
 */
export function createCameraPermissionState(
  source: RawPermissionSource,
  openSettingsFn: () => Promise<void> = () => Linking.openSettings(),
): CameraPermissionState {
  return {
    status: source.status,
    hasPermission: source.hasPermission,
    canRequestPermission: source.canRequestPermission,
    requestPermission: async () => {
      if (source.hasPermission) {
        return true;
      }
      if (!source.canRequestPermission) {
        return false;
      }
      return source.requestPermission();
    },
    openSettings: openSettingsFn,
  };
}
