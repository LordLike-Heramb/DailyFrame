import type { MediaAssetId, PhotoId } from '../value-objects/Id';
import { validateCropRect, type NormalizedCropRect } from './EditProject';

export type CollageLayoutId =
  | 'grid-2-h'
  | 'grid-2-v'
  | 'grid-3-left'
  | 'grid-3-top'
  | 'grid-4'
  | 'grid-6';

export type CollageAspectRatio = '1:1' | '4:5' | '16:9' | '3:4';

export interface CollageSlot {
  readonly slotIndex: number;
  readonly photoId: PhotoId | null;
  readonly offsetX: number; // -1 to 1
  readonly offsetY: number; // -1 to 1
  readonly scale: number; // 1 to 4
  readonly cropRect: NormalizedCropRect;
}

export interface CollageParameters {
  readonly layoutId: CollageLayoutId;
  readonly aspectRatio: CollageAspectRatio;
  readonly spacing: number; // 0 to 32 px
  readonly borderWidth: number; // 0 to 24 px
  readonly backgroundColor: string;
  readonly slots: readonly CollageSlot[];
}

export interface CollageProject {
  readonly id: string;
  readonly name: string | null;
  readonly params: CollageParameters;
  readonly exportedAssetId: MediaAssetId | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const DEFAULT_COLLAGE_PARAMETERS: CollageParameters = {
  layoutId: 'grid-2-v',
  aspectRatio: '1:1',
  spacing: 8,
  borderWidth: 8,
  backgroundColor: '#FFFFFF',
  slots: [
    {
      slotIndex: 0,
      photoId: null,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      cropRect: { x: 0, y: 0, width: 1, height: 1 },
    },
    {
      slotIndex: 1,
      photoId: null,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      cropRect: { x: 0, y: 0, width: 1, height: 1 },
    },
  ],
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function validateCollageSlot(slot: CollageSlot): CollageSlot {
  return {
    slotIndex: Math.max(0, Math.floor(slot.slotIndex)),
    photoId: slot.photoId,
    offsetX: clamp(slot.offsetX, -1, 1),
    offsetY: clamp(slot.offsetY, -1, 1),
    scale: clamp(slot.scale, 1, 4),
    cropRect: validateCropRect(slot.cropRect),
  };
}

export function validateCollageParameters(params: CollageParameters): CollageParameters {
  return {
    layoutId: params.layoutId,
    aspectRatio: params.aspectRatio,
    spacing: clamp(params.spacing, 0, 32),
    borderWidth: clamp(params.borderWidth, 0, 24),
    backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(params.backgroundColor)
      ? params.backgroundColor
      : '#FFFFFF',
    slots: params.slots.map(validateCollageSlot),
  };
}
