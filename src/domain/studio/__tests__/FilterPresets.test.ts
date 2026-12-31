import { DEFAULT_EDIT_PARAMETERS } from '../EditProject';
import { buildColorMatrix, computeCropForAspectRatio } from '../FilterPresets';

describe('FilterPresets & color matrix', () => {
  it('returns identity matrix for default edit parameters', () => {
    const matrix = buildColorMatrix(DEFAULT_EDIT_PARAMETERS);
    expect(matrix).toHaveLength(20);
    expect(matrix[0]).toBeCloseTo(1);
    expect(matrix[6]).toBeCloseTo(1);
    expect(matrix[12]).toBeCloseTo(1);
    expect(matrix[18]).toBeCloseTo(1);
    expect(matrix[4]).toBeCloseTo(0);
  });

  it('applies filter preset and intensity', () => {
    const monoFull = buildColorMatrix({
      ...DEFAULT_EDIT_PARAMETERS,
      filterPreset: 'mono',
      filterIntensity: 1,
    });
    expect(monoFull[0]).toBeCloseTo(0.299);
    expect(monoFull[1]).toBeCloseTo(0.587);

    const monoZero = buildColorMatrix({
      ...DEFAULT_EDIT_PARAMETERS,
      filterPreset: 'mono',
      filterIntensity: 0,
    });
    expect(monoZero[0]).toBeCloseTo(1);
  });

  it('computes centered crop rect for aspect ratio presets', () => {
    const squareFromWide = computeCropForAspectRatio('1:1', 1600, 800);
    expect(squareFromWide.width).toBeCloseTo(0.5);
    expect(squareFromWide.x).toBeCloseTo(0.25);
    expect(squareFromWide.height).toBe(1);

    const original = computeCropForAspectRatio('original', 1600, 800);
    expect(original).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});
