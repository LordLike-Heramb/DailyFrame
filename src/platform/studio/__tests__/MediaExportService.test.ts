import type { PhotoRepository } from '@/data/database/repositories/PhotoRepository';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { MediaExportService, type ExportFileWriter } from '../MediaExportService';

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

describe('MediaExportService', () => {
  it('throws VALIDATION_ERROR when exported bytes are empty', async () => {
    const mockRepo = {} as unknown as PhotoRepository;
    const mockWriter: ExportFileWriter = { writeBytes: jest.fn() };
    const service = new MediaExportService(mockRepo, mockWriter, 'file:///app');

    await expect(
      service.exportBytes(new Uint8Array(0), {
        role: 'edited',
        format: 'png',
        width: 100,
        height: 100,
      }),
    ).rejects.toThrow('Exported image data is empty');
    expect(mockWriter.writeBytes).not.toHaveBeenCalled();
  });

  it('writes derived asset to media/collages without touching originals and creates Photo', async () => {
    const createdAsset = {
      id: asMediaAssetId('asset-1'),
      relativePath: 'media/collages/test.png',
      mediaType: 'image' as const,
      role: 'collage' as const,
      mimeType: 'image/png',
      byteSize: 4,
      checksum: null,
      width: 1080,
      height: 1080,
      createdAt: '2026-12-31T00:00:00.000Z',
    };
    const createdPhoto = {
      id: asPhotoId('photo-1'),
      collectionId: asCollectionId('col-1'),
      originalAssetId: createdAsset.id,
      assignedLocalDate: parseLocalDate('2026-12-31'),
      capturedAtUtc: null,
      captureTimezoneOffsetMinutes: null,
      importSource: 'gallery' as const,
      width: 1080,
      height: 1080,
      createdAt: '2026-12-31T00:00:00.000Z',
      updatedAt: '2026-12-31T00:00:00.000Z',
    };

    const mockRepo = {
      createMediaAsset: jest.fn(async () => createdAsset),
      createPhoto: jest.fn(async () => createdPhoto),
    } as unknown as PhotoRepository;

    const mockWriter: ExportFileWriter = {
      writeBytes: jest.fn(async (dirPath, fileName) => `${dirPath}/${fileName}`),
    };

    const service = new MediaExportService(mockRepo, mockWriter, 'file:///app');
    const result = await service.exportBytes(new Uint8Array([1, 2, 3, 4]), {
      role: 'collage',
      format: 'png',
      width: 1080,
      height: 1080,
      collectionId: asCollectionId('col-1'),
      collectionTimezoneId: 'UTC',
    });

    expect(mockWriter.writeBytes).toHaveBeenCalledWith(
      'file:///app/media/collages',
      expect.stringMatching(/\.png$/),
      expect.any(Uint8Array),
    );
    expect(result.mediaAsset).toEqual(createdAsset);
    expect(result.photo).toEqual(createdPhoto);
  });
});
