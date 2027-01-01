import type { VideoTimelineManifest } from '@/domain/studio/video/VideoTimelineManifest';

import type { DailyframeVideoRendererNativeModule } from '../../../../../modules/dailyframe-video-renderer/src/DailyframeVideoRendererModule';
import { NativeVideoRendererAdapter } from '../NativeVideoRendererAdapter';

const MANIFEST: VideoTimelineManifest = {
  version: 1,
  projectId: 'vp-1',
  width: 1080,
  height: 1920,
  fps: 30,
  quality: 'high',
  backgroundColor: '#000000',
  totalDurationMs: 2500,
  segments: [],
  music: {
    trackId: null,
    audioUri: null,
    volume: 0.7,
  },
};

describe('NativeVideoRendererAdapter', () => {
  it('returns false for isSupported when native module is unavailable', async () => {
    const adapter = new NativeVideoRendererAdapter(null);
    await expect(adapter.isSupported()).resolves.toBe(false);
  });

  it('forwards progress events and resolves native render result', async () => {
    let listener:
      | ((event: { progress: number; currentSegmentIndex: number; totalSegments: number }) => void)
      | null = null;
    const remove = jest.fn();

    const mockModule: DailyframeVideoRendererNativeModule = {
      isSupported: jest.fn(async () => true),
      addListener: jest.fn((_event, cb) => {
        listener = cb;
        return { remove };
      }),
      renderVideo: jest.fn(async () => {
        listener?.({ progress: 0.5, currentSegmentIndex: 0, totalSegments: 1 });
        return {
          outputUri: 'file:///out.mp4',
          durationMs: 2500,
          byteSize: 1024,
          width: 1080,
          height: 1920,
        };
      }),
      cancelRender: jest.fn(),
    };

    const adapter = new NativeVideoRendererAdapter(mockModule);
    const progress: number[] = [];
    const result = await adapter.render(MANIFEST, 'file:///out.mp4', (p) => {
      progress.push(p.progress);
    });

    expect(progress).toEqual([0.5]);
    expect(result.outputUri).toBe('file:///out.mp4');
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('calls cancelRender when abortSignal aborts', async () => {
    const controller = new AbortController();
    const cancelRender = jest.fn();

    const mockModule: DailyframeVideoRendererNativeModule = {
      isSupported: jest.fn(async () => true),
      addListener: jest.fn(() => ({ remove: jest.fn() })),
      renderVideo: jest.fn(async () => {
        controller.abort();
        throw new Error('Cancelled');
      }),
      cancelRender,
    };

    const adapter = new NativeVideoRendererAdapter(mockModule);
    await expect(
      adapter.render(MANIFEST, 'file:///out.mp4', () => undefined, controller.signal),
    ).rejects.toThrow('Cancelled');

    expect(cancelRender).toHaveBeenCalledTimes(1);
  });
});
