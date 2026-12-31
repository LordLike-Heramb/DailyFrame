import {
  DEFAULT_COLLAGE_PARAMETERS,
  validateCollageParameters,
} from '../CollageProject';

describe('CollageProject validation', () => {
  it('clamps spacing, borderWidth, and validates hex backgroundColor', () => {
    const validated = validateCollageParameters({
      ...DEFAULT_COLLAGE_PARAMETERS,
      spacing: 100,
      borderWidth: -5,
      backgroundColor: 'invalid-color',
    });

    expect(validated.spacing).toBe(32);
    expect(validated.borderWidth).toBe(0);
    expect(validated.backgroundColor).toBe('#FFFFFF');
  });

  it('clamps slot scale and offsets', () => {
    const validated = validateCollageParameters({
      ...DEFAULT_COLLAGE_PARAMETERS,
      slots: [
        {
          slotIndex: 0,
          photoId: null,
          offsetX: -3,
          offsetY: 4,
          scale: 0.2,
          cropRect: { x: 0, y: 0, width: 1, height: 1 },
        },
      ],
    });

    const slot = validated.slots[0]!;
    expect(slot.offsetX).toBe(-1);
    expect(slot.offsetY).toBe(1);
    expect(slot.scale).toBe(1);
  });
});
