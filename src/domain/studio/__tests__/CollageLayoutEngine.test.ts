import { asPhotoId } from '../../value-objects/Id';
import {
  computeCollageSlotRects,
  replaceSlotPhoto,
  resizeSlotsForLayout,
  swapCollageSlots,
} from '../CollageLayoutEngine';
import { DEFAULT_COLLAGE_PARAMETERS } from '../CollageProject';

describe('CollageLayoutEngine', () => {
  it('computes slot rects for grid-4 within border and spacing', () => {
    const rects = computeCollageSlotRects('grid-4', 200, 200, 10, 10);
    expect(rects).toHaveLength(4);
    // innerW = 180, w = (180 - 10)/2 = 85
    expect(rects[0]).toEqual({ x: 10, y: 10, width: 85, height: 85 });
    expect(rects[3]).toEqual({ x: 105, y: 105, width: 85, height: 85 });
  });

  it('resizes slots when switching layouts while preserving existing photos', () => {
    const initial = replaceSlotPhoto(DEFAULT_COLLAGE_PARAMETERS.slots, 0, asPhotoId('p1'));
    const expanded = resizeSlotsForLayout(initial, 'grid-4');
    expect(expanded).toHaveLength(4);
    expect(expanded[0]?.photoId).toBe(asPhotoId('p1'));
    expect(expanded[3]?.photoId).toBeNull();
  });

  it('swaps two slots and updates slotIndex', () => {
    let slots = replaceSlotPhoto(DEFAULT_COLLAGE_PARAMETERS.slots, 0, asPhotoId('p1'));
    slots = replaceSlotPhoto(slots, 1, asPhotoId('p2'));
    const swapped = swapCollageSlots(slots, 0, 1);
    expect(swapped[0]?.photoId).toBe(asPhotoId('p2'));
    expect(swapped[0]?.slotIndex).toBe(0);
    expect(swapped[1]?.photoId).toBe(asPhotoId('p1'));
    expect(swapped[1]?.slotIndex).toBe(1);
  });
});
