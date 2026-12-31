import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import type { CameraLifecycleStatus, CameraPosition, CameraSessionError } from './types';

export interface CameraLifecycleInput {
  readonly isFocused: boolean;
  readonly isAppActive: boolean;
  readonly hasPermission: boolean;
  readonly canRequestPermission: boolean;
  readonly hasDevice: boolean;
  readonly error: CameraSessionError | null;
}

/**
 * Pure state-machine helper for camera lifecycle status.
 * Ensures camera sessions are never active when unfocused or backgrounded.
 */
export function resolveCameraLifecycleStatus(input: CameraLifecycleInput): CameraLifecycleStatus {
  if (input.error) {
    return 'error';
  }
  if (!input.hasPermission) {
    return input.canRequestPermission ? 'permission-required' : 'permission-denied';
  }
  if (!input.hasDevice) {
    return 'unavailable';
  }
  if (!input.isFocused || !input.isAppActive) {
    return 'inactive';
  }
  return 'ready';
}

export function useAppActiveState(): boolean {
  const [isAppActive, setIsAppActive] = useState<boolean>(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsAppActive(nextState === 'active');
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return isAppActive;
}

export function toggleCameraPosition(current: CameraPosition): CameraPosition {
  return current === 'back' ? 'front' : 'back';
}
