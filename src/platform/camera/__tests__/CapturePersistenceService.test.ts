import type { Collection } from '@/domain/entities/Collection';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { CapturePersistenceService } from '../CapturePersistenceService';
import type { CapturedPhotoPayload } from '../types';

function makeCollection(): Collection {
  return {
    id: asCollectionId('col-1'),
    name: 'Daily',
    collectionType: 'monthly',
    startDate: null,
    endDate: null,
    description: null,
    coverPhotoId: null,
    timezoneId: 'UTC',
    reminderEnabled: false,
    reminderLocalTime: null,
    archivedAt: null,
    createdAt: '2026-12-31T00:00:00.000Z',
    updatedAt: '2026-12-31T00:00:00.000Z',
  };
}

function makeCapture(overrides: Partial<CapturedPhotoPayload> = {}): CapturedPhotoPayload {
  return {
    uri: 'file:///tmp/capture-1.jpg',
    width: 1920,
    height: 1080,
    capturedAtUtc: '2026-12-31T06:00:00.000Z',
    cleanup: jest.fn(async () => undefined),
    ...overrides,
  };
}

describe('CapturePersistenceService', () => {
  it('persists a captured photo with default todayLocalDate and cleans up temp file', async () => {
    const importPhoto = jest.fn(async () => ({
      photo: {
        id: asPhotoId('photo-1'),
        collectionId: asCollectionId('col-1'),
        originalAssetId: asMediaAssetId('asset-1'),
        assignedLocalDate: parseLocalDate('2026-12-31'),
        capturedAtUtc: '2026-12-31T06:00:00.000Z',
        captureTimezoneOffsetMinutes: 0,
        importSource: 'camera' as const,
        width: 1920,
        height: 1080,
        createdAt: '2026-12-31T06:00:00.000Z',
      },
      mediaAsset: {
        id: asMediaAssetId('asset-1'),
        relativePath: 'originals/asset-1.jpg',
        sha256Checksum: 'abc',
        byteSize: 100,
        mimeType: 'image/jpeg',
        width: 1920,
        height: 1080,
        createdAt: '2026-12-31T06:00:00.000Z',
      },
      deduplicated: false,
    }));

    const service = new CapturePersistenceService({ importPhoto } as never);
    const capture = makeCapture();
    const now = new Date('2026-12-31T06:00:00.000Z');

    const result = await service.persistCapture({ capture, collection: makeCollection() }, now);

    expect(result.photo.id).toBe('photo-1');
    expect(importPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceUri: 'file:///tmp/capture-1.jpg',
        assignedLocalDate: '2026-12-31',
        importSource: 'camera',
        capturedAtUtc: '2026-12-31T06:00:00.000Z',
      }),
      now,
    );
    expect(capture.cleanup).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid capture URI without calling importPhoto', async () => {
    const importPhoto = jest.fn();
    const service = new CapturePersistenceService({ importPhoto } as never);
    const capture = makeCapture({ uri: '' });

    await expect(service.persistCapture({ capture, collection: makeCollection() })).rejects.toThrow(
      PersistenceError,
    );
    expect(importPhoto).not.toHaveBeenCalled();
    expect(capture.cleanup).not.toHaveBeenCalled();
  });

  it('does not clean up temp file if importPhoto fails', async () => {
    const importPhoto = jest.fn(async () => {
      throw new PersistenceError('STORAGE_ERROR', 'Disk full');
    });
    const service = new CapturePersistenceService({ importPhoto } as never);
    const capture = makeCapture();

    await expect(service.persistCapture({ capture, collection: makeCollection() })).rejects.toThrow(
      'Disk full',
    );
    expect(capture.cleanup).not.toHaveBeenCalled();
  });
});
