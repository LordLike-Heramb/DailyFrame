import {
  DEFAULT_VIDEO_CONFIG,
  getOutputDimensions,
  validateVideoConfig,
} from '../VideoProject';

describe('VideoProject domain helpers', () => {
  it('clamps photo duration and transition duration', () => {
    const validated = validateVideoConfig({
      ...DEFAULT_VIDEO_CONFIG,
      defaultPhotoDurationMs: 1000,
      transition: {
        type: 'fade',
        durationMs: 900,
      },
      music: {
        trackId: 'calm-1',
        volume: 1.5,
      },
    });

    expect(validated.defaultPhotoDurationMs).toBe(1000);
    expect(validated.transition.durationMs).toBe(500);
    expect(validated.music.volume).toBe(1);
  });

  it('sets transition duration to 0 when transition type is none', () => {
    const validated = validateVideoConfig({
      ...DEFAULT_VIDEO_CONFIG,
      transition: {
        type: 'none',
        durationMs: 500,
      },
    });

    expect(validated.transition.durationMs).toBe(0);
  });

  it('computes even output dimensions for all aspect ratios and resolutions', () => {
    expect(getOutputDimensions('16:9', '1080p')).toEqual({ width: 1920, height: 1080 });
    expect(getOutputDimensions('9:16', '1080p')).toEqual({ width: 1080, height: 1920 });
    expect(getOutputDimensions('1:1', '1080p')).toEqual({ width: 1080, height: 1080 });
    expect(getOutputDimensions('16:9', '720p')).toEqual({ width: 1280, height: 720 });
    expect(getOutputDimensions('9:16', '720p')).toEqual({ width: 720, height: 1280 });
    expect(getOutputDimensions('1:1', '720p')).toEqual({ width: 720, height: 720 });
  });
});
