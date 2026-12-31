import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeRenderResult {
  readonly outputUri: string;
  readonly durationMs: number;
  readonly byteSize: number;
  readonly width: number;
  readonly height: number;
}

export interface NativeRenderProgressEvent {
  readonly progress: number;
  readonly currentSegmentIndex: number;
  readonly totalSegments: number;
}

export interface DailyframeVideoRendererNativeModule {
  isSupported(): Promise<boolean>;
  renderVideo(manifestJson: string, outputPath: string): Promise<NativeRenderResult>;
  cancelRender(): void;
  addListener(
    eventName: 'onRenderProgress',
    listener: (event: NativeRenderProgressEvent) => void,
  ): { remove(): void };
}

export const DailyframeVideoRendererModule =
  requireOptionalNativeModule<DailyframeVideoRendererNativeModule>('DailyframeVideoRenderer');
