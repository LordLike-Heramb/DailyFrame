import type { ImportPhotoResult, PhotoImportService } from '@/data/media/PhotoImportService';
import type { Collection } from '@/domain/entities/Collection';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import { todayInTimezone, type LocalDate } from '@/domain/value-objects/LocalDate';

import type { CapturedPhotoPayload } from './types';

export interface PersistCapturedPhotoRequest {
  readonly capture: CapturedPhotoPayload;
  readonly collection: Collection;
  readonly assignedLocalDate?: LocalDate;
}

export class CapturePersistenceService {
  constructor(private readonly photoImportService: PhotoImportService) {}

  async persistCapture(
    request: PersistCapturedPhotoRequest,
    now: Date = new Date(),
  ): Promise<ImportPhotoResult> {
    const { capture, collection } = request;

    if (!capture.uri || capture.uri.trim().length === 0) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        'Captured photo did not produce a valid file URI.',
      );
    }

    const assignedLocalDate =
      request.assignedLocalDate ?? todayInTimezone(collection.timezoneId, now);

    const result = await this.photoImportService.importPhoto(
      {
        sourceUri: capture.uri,
        extension: 'jpg',
        mimeType: 'image/jpeg',
        collectionId: collection.id,
        collectionTimezoneId: collection.timezoneId,
        assignedLocalDate,
        capturedAtUtc: capture.capturedAtUtc,
        captureTimezoneOffsetMinutes: -now.getTimezoneOffset(),
        importSource: 'camera',
        width: capture.width > 0 ? capture.width : null,
        height: capture.height > 0 ? capture.height : null,
      },
      now,
    );

    // Clean up temporary capture file only after persistence is confirmed.
    await capture.cleanup().catch(() => undefined);

    return result;
  }
}
