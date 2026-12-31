import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import type { VideoProjectRepository } from '@/data/studio/VideoProjectRepository';
import type { VideoTimelineManifest } from '@/domain/studio/video/VideoTimelineManifest';
import { asMediaAssetId } from '@/domain/value-objects/Id';

import { VideoExportService, type VideoExportFileSystem } from '../VideoExportService';
import type { VideoRendererAdapter } from '../VideoRendererAdapter';

const SAMPLE_MANIFEST: VideoTimelineManifest = {
  version: 1,
  projectId: 'vp-1',
  width: 1080,
  height: 1920,
  fps: 30,
  quality: 'high',
  backgroundColor: '#000000',
  totalDurationMs: 2500,
  segments: [
    {
      kind: 'titleCard',
      title: 'Test',
      subtitle: null,
      startMs: 0,
      durationMs: 2500,
      transitionIn: { type: 'fade', durationMs: 400 },
    },
  ],
  music: {
    trackId: null,
    audioUri: null,
    volume: 0.7,
  },
};

function makeMocks() {
  const photoRepo = {
    createMediaAsset: jest.fn(async (input) => ({
      id: asMediaAssetId('asset-1'),
      ...input,
      checksum: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    })),
  } as unknown as PhotoRepository;

  const videoProjectRepo = {
    updateStatus: jest.fn(async () => undefined),
  } as unknown as VideoProjectRepository;

  const fs: VideoExportFileSystem = {
    ensureDirectory: jest.fn(async () => undefined),
    exists: jest.fn(async () => true),
    getFileSize: jest.fn(async () => 1024000),
    moveFile: jest.fn(async () => undefined),
    deleteFileIfExists: jest.fn(async () => undefined),
  };

  return { photoRepo, videoProjectRepo, fs };
}

describe('VideoExportService', () => {
  it('exports video, registers MediaAsset, and updates project status', async () => {
    const { photoRepo, videoProjectRepo, fs } = makeMocks();
    const renderer: VideoRendererAdapter = {
      engineName: 'mock-renderer',
      isSupported: async () => true,
      render: async (_manifest, outputPath, onProgress) => {
        onProgress({ progress: 0.5, currentSegmentIndex: 0, totalSegments: 1 });
        return {
          outputUri: outputPath,
          durationMs: 2500,
          byteSize: 1024000,
          width: 1080,
          height: 1920,
        };
      },
    };

    const service = new VideoExportService(
      photoRepo,
      videoProjectRepo,
      renderer,
      fs,
      'file:///doc',
    );

    const progressEvents: number[] = [];
    const result = await service.exportVideo(SAMPLE_MANIFEST, (p) => {
      progressEvents.push(p.progress);
    });

    expect(progressEvents).toEqual([0.5]);
    expect(result.mediaAsset.mediaType).toBe('video');
    expect(result.mediaAsset.role).toBe('video');
    expect(fs.moveFile).toHaveBeenCalledTimes(1);
    expect(videoProjectRepo.updateStatus).toHaveBeenLastCalledWith('vp-1', 'exported', {
      exportProgress: 1,
      exportedAssetId: 'asset-1',
      lastError: null,
    });
  });

  it('cleans up temp file and resets status on cancellation', async () => {
    const { photoRepo, videoProjectRepo, fs } = makeMocks();
    const controller = new AbortController();
    const renderer: VideoRendererAdapter = {
      engineName: 'mock-renderer',
      isSupported: async () => true,
      render: async () => {
        controller.abort();
        throw new Error('Cancelled');
      },
    };

    const service = new VideoExportService(
      photoRepo,
      videoProjectRepo,
      renderer,
      fs,
      'file:///doc',
    );

    await expect(
      service.exportVideo(SAMPLE_MANIFEST, () => undefined, controller.signal),
    ).rejects.toThrow('Cancelled');

    expect(fs.deleteFileIfExists).toHaveBeenCalledTimes(1);
    expect(videoProjectRepo.updateStatus).toHaveBeenLastCalledWith('vp-1', 'draft', {
      exportProgress: 0,
      lastError: null,
    });
  });

  it('cleans up temp file and marks failed on render error', async () => {
    const { photoRepo, videoProjectRepo, fs } = makeMocks();
    const renderer: VideoRendererAdapter = {
      engineName: 'mock-renderer',
      isSupported: async () => true,
      render: async () => {
        throw new Error('Disk full');
      },
    };

    const service = new VideoExportService(
      photoRepo,
      videoProjectRepo,
      renderer,
      fs,
      'file:///doc',
    );

    await expect(service.exportVideo(SAMPLE_MANIFEST, () => undefined)).rejects.toThrow(
      'Disk full',
    );

    expect(fs.deleteFileIfExists).toHaveBeenCalledTimes(1);
    expect(videoProjectRepo.updateStatus).toHaveBeenLastCalledWith('vp-1', 'failed', {
      exportProgress: 0,
      lastError: 'Disk full',
    });
  });

  it('deletes moved final file if database registration fails', async () => {
    const { photoRepo, videoProjectRepo, fs } = makeMocks();
    (photoRepo.createMediaAsset as jest.Mock).mockRejectedValueOnce(new Error('DB write failed'));

    const renderer: VideoRendererAdapter = {
      engineName: 'mock-renderer',
      isSupported: async () => true,
      render: async (_manifest, outputPath) => ({
        outputUri: outputPath,
        durationMs: 2500,
        byteSize: 1024000,
        width: 1080,
        height: 1920,
      }),
    };

    const service = new VideoExportService(
      photoRepo,
      videoProjectRepo,
      renderer,
      fs,
      'file:///doc',
    );

    await expect(service.exportVideo(SAMPLE_MANIFEST, () => undefined)).rejects.toThrow(
      'DB write failed',
    );

    expect(fs.deleteFileIfExists).toHaveBeenCalledTimes(2);
  });

  it('rejects sharing when exported file is missing or empty', async () => {
    const { photoRepo, videoProjectRepo, fs } = makeMocks();
    (fs.exists as jest.Mock).mockResolvedValueOnce(false);

    const renderer: VideoRendererAdapter = {
      engineName: 'mock-renderer',
      isSupported: async () => true,
      render: async (_manifest, outputPath) => ({
        outputUri: outputPath,
        durationMs: 2500,
        byteSize: 1024000,
        width: 1080,
        height: 1920,
      }),
    };

    const service = new VideoExportService(
      photoRepo,
      videoProjectRepo,
      renderer,
      fs,
      'file:///doc',
    );

    await expect(service.shareVideo('file:///doc/media/videos/missing.mp4')).rejects.toThrow(
      'Cannot share video: exported file is missing or empty',
    );
  });
});
