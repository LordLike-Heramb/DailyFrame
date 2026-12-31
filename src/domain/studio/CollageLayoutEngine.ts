import type { PhotoId } from '../value-objects/Id';
import type { CollageAspectRatio, CollageLayoutId, CollageSlot } from './CollageProject';

export interface LayoutRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CollageLayoutDefinition {
  readonly id: CollageLayoutId;
  readonly label: string;
  readonly slotCount: number;
}

export const COLLAGE_LAYOUTS: readonly CollageLayoutDefinition[] = [
  { id: 'grid-2-v', label: '2 Columns', slotCount: 2 },
  { id: 'grid-2-h', label: '2 Rows', slotCount: 2 },
  { id: 'grid-3-left', label: '3 Left', slotCount: 3 },
  { id: 'grid-3-top', label: '3 Top', slotCount: 3 },
  { id: 'grid-4', label: '4 Grid', slotCount: 4 },
  { id: 'grid-6', label: '6 Grid', slotCount: 6 },
];

export function getCollageAspectRatioValue(ratio: CollageAspectRatio): number {
  switch (ratio) {
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '16:9':
      return 16 / 9;
    case '3:4':
      return 3 / 4;
  }
}

export function getSlotCountForLayout(layoutId: CollageLayoutId): number {
  return COLLAGE_LAYOUTS.find((l) => l.id === layoutId)?.slotCount ?? 2;
}

/**
 * Computes pixel rectangles for each slot in a collage canvas.
 */
export function computeCollageSlotRects(
  layoutId: CollageLayoutId,
  canvasWidth: number,
  canvasHeight: number,
  borderWidth: number,
  spacing: number,
): LayoutRect[] {
  const innerX = borderWidth;
  const innerY = borderWidth;
  const innerW = Math.max(1, canvasWidth - borderWidth * 2);
  const innerH = Math.max(1, canvasHeight - borderWidth * 2);

  switch (layoutId) {
    case 'grid-2-v': {
      const w = (innerW - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: w, height: innerH },
        { x: innerX + w + spacing, y: innerY, width: w, height: innerH },
      ];
    }
    case 'grid-2-h': {
      const h = (innerH - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: innerW, height: h },
        { x: innerX, y: innerY + h + spacing, width: innerW, height: h },
      ];
    }
    case 'grid-3-left': {
      const w = (innerW - spacing) / 2;
      const h = (innerH - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: w, height: innerH },
        { x: innerX + w + spacing, y: innerY, width: w, height: h },
        { x: innerX + w + spacing, y: innerY + h + spacing, width: w, height: h },
      ];
    }
    case 'grid-3-top': {
      const w = (innerW - spacing) / 2;
      const h = (innerH - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: innerW, height: h },
        { x: innerX, y: innerY + h + spacing, width: w, height: h },
        { x: innerX + w + spacing, y: innerY + h + spacing, width: w, height: h },
      ];
    }
    case 'grid-4': {
      const w = (innerW - spacing) / 2;
      const h = (innerH - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: w, height: h },
        { x: innerX + w + spacing, y: innerY, width: w, height: h },
        { x: innerX, y: innerY + h + spacing, width: w, height: h },
        { x: innerX + w + spacing, y: innerY + h + spacing, width: w, height: h },
      ];
    }
    case 'grid-6': {
      const w = (innerW - spacing * 2) / 3;
      const h = (innerH - spacing) / 2;
      return [
        { x: innerX, y: innerY, width: w, height: h },
        { x: innerX + w + spacing, y: innerY, width: w, height: h },
        { x: innerX + (w + spacing) * 2, y: innerY, width: w, height: h },
        { x: innerX, y: innerY + h + spacing, width: w, height: h },
        { x: innerX + w + spacing, y: innerY + h + spacing, width: w, height: h },
        { x: innerX + (w + spacing) * 2, y: innerY + h + spacing, width: w, height: h },
      ];
    }
  }
}

export function resizeSlotsForLayout(
  existingSlots: readonly CollageSlot[],
  layoutId: CollageLayoutId,
): CollageSlot[] {
  const targetCount = getSlotCountForLayout(layoutId);
  const result: CollageSlot[] = [];
  for (let i = 0; i < targetCount; i++) {
    const existing = existingSlots[i];
    if (existing) {
      result.push({ ...existing, slotIndex: i });
    } else {
      result.push({
        slotIndex: i,
        photoId: null,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
        cropRect: { x: 0, y: 0, width: 1, height: 1 },
      });
    }
  }
  return result;
}

export function replaceSlotPhoto(
  slots: readonly CollageSlot[],
  slotIndex: number,
  photoId: PhotoId | null,
): CollageSlot[] {
  return slots.map((slot) =>
    slot.slotIndex === slotIndex
      ? { ...slot, photoId, offsetX: 0, offsetY: 0, scale: 1 }
      : slot,
  );
}

export function swapCollageSlots(
  slots: readonly CollageSlot[],
  indexA: number,
  indexB: number,
): CollageSlot[] {
  if (
    indexA < 0 ||
    indexB < 0 ||
    indexA >= slots.length ||
    indexB >= slots.length ||
    indexA === indexB
  ) {
    return [...slots];
  }
  const next = [...slots];
  const slotA = next[indexA]!;
  const slotB = next[indexB]!;
  next[indexA] = { ...slotB, slotIndex: indexA };
  next[indexB] = { ...slotA, slotIndex: indexB };
  return next;
}
