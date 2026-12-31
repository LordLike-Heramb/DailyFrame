export interface MusicTrack {
  readonly id: string;
  readonly title: string;
  readonly mood: 'calm' | 'warm' | 'uplifting';
  readonly license: 'CC0-1.0';
  readonly bundledAssetPath: string | null;
}

export const BUNDLED_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    id: 'calm-morning',
    title: 'Calm Morning',
    mood: 'calm',
    license: 'CC0-1.0',
    bundledAssetPath: null,
  },
  {
    id: 'warm-memories',
    title: 'Warm Memories',
    mood: 'warm',
    license: 'CC0-1.0',
    bundledAssetPath: null,
  },
  {
    id: 'gentle-horizon',
    title: 'Gentle Horizon',
    mood: 'uplifting',
    license: 'CC0-1.0',
    bundledAssetPath: null,
  },
];

export function findMusicTrackById(trackId: string | null): MusicTrack | null {
  if (!trackId) {
    return null;
  }
  return BUNDLED_MUSIC_TRACKS.find((track) => track.id === trackId) ?? null;
}
