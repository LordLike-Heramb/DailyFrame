import {
  DEFAULT_EDIT_PARAMETERS,
  isDefaultEditParameters,
  validateCropRect,
  validateEditParameters,
} from '../EditProject';

describe('EditProject validation', () => {
  it('recognizes default edit parameters', () => {
    expect(isDefaultEditParameters(DEFAULT_EDIT_PARAMETERS)).toBe(true);
    expect(
      isDefaultEditParameters({
        ...DEFAULT_EDIT_PARAMETERS,
        brightness: 0.2,
      }),
    ).toBe(false);
  });

  it('clamps brightness, contrast, saturation, and filterIntensity', () => {
    const validated = validateEditParameters({
      ...DEFAULT_EDIT_PARAMETERS,
      brightness: 5,
      contrast: -1,
      saturation: 10,
      filterIntensity: 2,
    });

    expect(validated.brightness).toBe(1);
    expect(validated.contrast).toBe(0);
    expect(validated.saturation).toBe(2);
    expect(validated.filterIntensity).toBe(1);
  });

  it('clamps cropRect within [0, 1] bounds', () => {
    const rect = validateCropRect({ x: -0.5, y: 0.8, width: 2, height: 0.5 });
    expect(rect.x).toBe(0);
    expect(rect.y).toBe(0.8);
    expect(rect.width).toBe(1);
    expect(rect.height).toBeCloseTo(0.2);
  });
});
