import type { PhotoId } from '../value-objects/Id';

export type AspectRatioPreset = 'original' | '1:1' | '4:5' | '16:9' | '3:4';
export type FilterPresetId = 'none' | 'warm' | 'cool' | 'mono' | 'vivid' | 'fade';

export interface NormalizedCropRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface EditParameters {
  readonly cropRect: NormalizedCropRect;
  readonly rotationDegrees: 0 | 90 | 180 | 270;
  readonly aspectRatio: AspectRatioPreset;
  readonly brightness: number; // -1 to 1
  readonly contrast: number; // 0 to 2 (1 = neutral)
  readonly saturation: number; // 0 to 2 (1 = neutral)
  readonly filterPreset: FilterPresetId;
  readonly filterIntensity: number; // 0 to 1
}

export interface EditProject {
  readonly id: string;
  readonly photoId: PhotoId;
  readonly params: EditParameters;
  readonly updatedAt: string;
}

export const DEFAULT_CROP_RECT: NormalizedCropRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const DEFAULT_EDIT_PARAMETERS: EditParameters = {
  cropRect: DEFAULT_CROP_RECT,
  rotationDegrees: 0,
  aspectRatio: 'original',
  brightness: 0,
  contrast: 1,
  saturation: 1,
  filterPreset: 'none',
  filterIntensity: 1,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function validateCropRect(rect: NormalizedCropRect): NormalizedCropRect {
  const x = clamp(rect.x, 0, 0.99);
  const y = clamp(rect.y, 0, 0.99);
  const width = clamp(rect.width, 0.01, 1 - x);
  const height = clamp(rect.height, 0.01, 1 - y);
  return { x, y, width, height };
}

export function validateEditParameters(params: EditParameters): EditParameters {
  const validRotations = new Set([0, 90, 180, 270]);
  const rotationDegrees = validRotations.has(params.rotationDegrees)
    ? params.rotationDegrees
    : 0;

  return {
    cropRect: validateCropRect(params.cropRect),
    rotationDegrees,
    aspectRatio: params.aspectRatio,
    brightness: clamp(params.brightness, -1, 1),
    contrast: clamp(params.contrast, 0, 2),
    saturation: clamp(params.saturation, 0, 2),
    filterPreset: params.filterPreset,
    filterIntensity: clamp(params.filterIntensity, 0, 1),
  };
}

export function isDefaultEditParameters(params: EditParameters): boolean {
  return (
    params.cropRect.x === 0 &&
    params.cropRect.y === 0 &&
    params.cropRect.width === 1 &&
    params.cropRect.height === 1 &&
    params.rotationDegrees === 0 &&
    params.aspectRatio === 'original' &&
    params.brightness === 0 &&
    params.contrast === 1 &&
    params.saturation === 1 &&
    params.filterPreset === 'none' &&
    params.filterIntensity === 1
  );
}
