export type CameraPosition = 'back' | 'front';

export type CameraPermissionStatus = 'authorized' | 'denied' | 'not-determined' | 'restricted';

export interface CameraPermissionState {
  readonly status: CameraPermissionStatus;
  readonly hasPermission: boolean;
  readonly canRequestPermission: boolean;
  readonly requestPermission: () => Promise<boolean>;
  readonly openSettings: () => Promise<void>;
}

export type CameraFlashMode = 'off' | 'on' | 'auto';

export interface CameraCapabilities {
  readonly hasFlash: boolean;
  readonly supportedFlashModes: readonly CameraFlashMode[];
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly supportsFocus: boolean;
  readonly supportsExposure: boolean;
  readonly minExposure: number;
  readonly maxExposure: number;
}

export type CameraLifecycleStatus =
  | 'initializing'
  | 'ready'
  | 'permission-required'
  | 'permission-denied'
  | 'unavailable'
  | 'inactive'
  | 'error';

export interface CameraSessionError {
  readonly code: string;
  readonly message: string;
  readonly recoverable: boolean;
}

export interface CapturedPhotoPayload {
  readonly uri: string;
  readonly width: number;
  readonly height: number;
  readonly capturedAtUtc: string;
  readonly cleanup: () => Promise<void>;
}
