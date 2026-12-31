import type { VideoTimelineManifest } from '@/domain/studio/video/VideoTimelineManifest';

import {
  DailyframeVideoRendererModule,
  type DailyframeVideoRendererNativeModule,
} from '../../../../modules/dailyframe-video-renderer/src/DailyframeVideoRendererModule';
import type {
  VideoRendererAdapter,
  VideoRenderProgress,
  VideoRenderResult,
} from './VideoRendererAdapter';

export class NativeVideoRendererAdapter implements VideoRendererAdapter {
  readonly engineName = 'DailyframeNativeVideoRenderer';

  constructor(
    private readonly nativeModule: DailyframeVideoRendererNativeModule | null = DailyframeVideoRendererModule,
  ) {}

  async isSupported(): Promise<boolean> {
    if (!this.nativeModule) {
      return false;
    }
    return this.nativeModule.isSupported();
  }

  async render(
    manifest: VideoTimelineManifest,
    outputPath: string,
    onProgress: (progress: VideoRenderProgress) => void,
    abortSignal?: AbortSignal,
  ): Promise<VideoRenderResult> {
    if (!this.nativeModule) {
      throw new Error('Native video renderer module is not linked in this build.');
    }

    if (abortSignal?.aborted) {
      throw new Error('Video render cancelled before start.');
    }

    const subscription = this.nativeModule.addListener('onRenderProgress', (event) => {
      onProgress({
        progress: event.progress,
        currentSegmentIndex: event.currentSegmentIndex,
        totalSegments: event.totalSegments,
      });
    });

    const onAbort = () => {
      this.nativeModule?.cancelRender();
    };
    abortSignal?.addEventListener('abort', onAbort, { once: true });

    try {
      const result = await this.nativeModule.renderVideo(JSON.stringify(manifest), outputPath);
      return result;
    } finally {
      subscription.remove();
      abortSignal?.removeEventListener('abort', onAbort);
    }
  }
}
