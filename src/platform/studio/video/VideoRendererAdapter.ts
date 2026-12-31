import type { VideoTimelineManifest } from '@/domain/studio/video/VideoTimelineManifest';

export interface VideoRenderProgress {
  readonly progress: number; // 0 to 1
  readonly currentSegmentIndex: number;
  readonly totalSegments: number;
}

export interface VideoRenderResult {
  readonly outputUri: string;
  readonly durationMs: number;
  readonly byteSize: number;
  readonly width: number;
  readonly height: number;
}

export interface VideoRendererAdapter {
  readonly engineName: string;
  isSupported(): Promise<boolean>;
  render(
    manifest: VideoTimelineManifest,
    outputPath: string,
    onProgress: (progress: VideoRenderProgress) => void,
    abortSignal?: AbortSignal,
  ): Promise<VideoRenderResult>;
}
