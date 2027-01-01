import type { CollectionId, PhotoId } from '../value-objects/Id';

export type CollectionType = 'album' | 'monthly' | 'yearly' | 'custom';

export interface Collection {
  readonly id: CollectionId;
  readonly name: string;
  readonly description: string | null;
  readonly collectionType: CollectionType;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly selectedDates?: readonly string[] | null;
  readonly timezoneId: string;
  readonly coverPhotoId: PhotoId | null;
  readonly reminderEnabled: boolean;
  readonly reminderLocalTime: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
}

export interface CollectionWithStats extends Collection {
  readonly photoCount: number;
  readonly coverRelativePath: string | null;
}

export interface CreateCollectionInput {
  readonly name: string;
  readonly description?: string | null;
  readonly collectionType: CollectionType;
  readonly startDate?: string | null;
  readonly endDate?: string | null;
  readonly selectedDates?: readonly string[] | null;
  readonly timezoneId: string;
  readonly reminderEnabled?: boolean;
  readonly reminderLocalTime?: string | null;
}

export interface UpdateCollectionInput {
  readonly startDate?: string | null;
  readonly endDate?: string | null;
  readonly selectedDates?: readonly string[] | null;
  readonly name?: string;
  readonly description?: string | null;
}
