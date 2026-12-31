import type { AspectRatioPreset, EditParameters, FilterPresetId, NormalizedCropRect } from './EditProject';

export interface FilterPresetDefinition {
  readonly id: FilterPresetId;
  readonly label: string;
  readonly matrix: readonly number[]; // 4x5 color matrix (20 numbers)
}

const IDENTITY_MATRIX: readonly number[] = [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
];

export const FILTER_PRESETS: readonly FilterPresetDefinition[] = [
  { id: 'none', label: 'Original', matrix: IDENTITY_MATRIX },
  {
    id: 'warm',
    label: 'Warm',
    matrix: [
      1.12, 0, 0, 0, 0.04,
      0, 1.03, 0, 0, 0.01,
      0, 0, 0.88, 0, -0.02,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'cool',
    label: 'Cool',
    matrix: [
      0.9, 0, 0, 0, -0.02,
      0, 1.0, 0, 0, 0.01,
      0, 0, 1.14, 0, 0.04,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'mono',
    label: 'Mono',
    matrix: [
      0.299, 0.587, 0.114, 0, 0,
      0.299, 0.587, 0.114, 0, 0,
      0.299, 0.587, 0.114, 0, 0,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'vivid',
    label: 'Vivid',
    matrix: [
      1.22, -0.1, -0.05, 0, 0,
      -0.05, 1.22, -0.05, 0, 0,
      -0.05, -0.1, 1.22, 0, 0,
      0, 0, 0, 1, 0,
    ],
  },
  {
    id: 'fade',
    label: 'Fade',
    matrix: [
      0.9, 0.05, 0.05, 0, 0.06,
      0.05, 0.9, 0.05, 0, 0.06,
      0.05, 0.05, 0.9, 0, 0.08,
      0, 0, 0, 1, 0,
    ],
  },
];

function multiplyColorMatrices(a: readonly number[], b: readonly number[]): number[] {
  const result = new Array<number>(20).fill(0);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += (a[row * 5 + k] ?? 0) * (b[k * 5 + col] ?? 0);
      }
      if (col === 4) {
        sum += a[row * 5 + 4] ?? 0;
      }
      result[row * 5 + col] = sum;
    }
  }
  return result;
}

function interpolateMatrix(base: readonly number[], target: readonly number[], t: number): number[] {
  const clamped = Math.min(1, Math.max(0, t));
  return base.map((v, i) => v + ((target[i] ?? v) - v) * clamped);
}

/**
 * Builds a 4x5 Skia-compatible color matrix from EditParameters.
 */
export function buildColorMatrix(params: Pick<EditParameters, 'brightness' | 'contrast' | 'saturation' | 'filterPreset' | 'filterIntensity'>): number[] {
  // 1. Brightness (-1..1 -> offset)
  const b = params.brightness;
  const brightnessMatrix = [
    1, 0, 0, 0, b,
    0, 1, 0, 0, b,
    0, 0, 1, 0, b,
    0, 0, 0, 1, 0,
  ];

  // 2. Contrast (0..2)
  const c = params.contrast;
  const t = 0.5 * (1 - c);
  const contrastMatrix = [
    c, 0, 0, 0, t,
    0, c, 0, 0, t,
    0, 0, c, 0, t,
    0, 0, 0, 1, 0,
  ];

  // 3. Saturation (0..2)
  const s = params.saturation;
  const invS = 1 - s;
  const r = 0.2126 * invS;
  const g = 0.7152 * invS;
  const bl = 0.0722 * invS;
  const saturationMatrix = [
    r + s, g, bl, 0, 0,
    r, g + s, bl, 0, 0,
    r, g, bl + s, 0, 0,
    0, 0, 0, 1, 0,
  ];

  let combined = multiplyColorMatrices(contrastMatrix, brightnessMatrix);
  combined = multiplyColorMatrices(saturationMatrix, combined);

  // 4. Filter preset + intensity
  const preset = FILTER_PRESETS.find((p) => p.id === params.filterPreset);
  if (preset && preset.id !== 'none' && params.filterIntensity > 0) {
    const blended = interpolateMatrix(IDENTITY_MATRIX, preset.matrix, params.filterIntensity);
    combined = multiplyColorMatrices(blended, combined);
  }

  return combined;
}

export function computeCropForAspectRatio(
  preset: AspectRatioPreset,
  imageWidth: number,
  imageHeight: number,
): NormalizedCropRect {
  if (preset === 'original' || imageWidth <= 0 || imageHeight <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const ratioMap: Record<Exclude<AspectRatioPreset, 'original'>, number> = {
    '1:1': 1,
    '4:5': 4 / 5,
    '16:9': 16 / 9,
    '3:4': 3 / 4,
  };

  const targetRatio = ratioMap[preset];
  const currentRatio = imageWidth / imageHeight;

  if (Math.abs(currentRatio - targetRatio) < 0.001) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  if (currentRatio > targetRatio) {
    const newWidth = targetRatio / currentRatio;
    return {
      x: (1 - newWidth) / 2,
      y: 0,
      width: newWidth,
      height: 1,
    };
  }

  const newHeight = currentRatio / targetRatio;
  return {
    x: 0,
    y: (1 - newHeight) / 2,
    width: 1,
    height: newHeight,
  };
}
