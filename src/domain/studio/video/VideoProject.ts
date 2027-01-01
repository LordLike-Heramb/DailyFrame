import type { CollectionId, MediaAssetId, PhotoId } from '@/domain/value-objects/Id';
import type { LocalDate } from '@/domain/value-objects/LocalDate';

export type VideoProjectType = 'chronological' | 'highlight';
export type VideoProjectStatus = 'draft' | 'ready' | 'exporting' | 'exported' | 'failed';
export type VideoAspectRatio = '16:9' | '9:16' | '1:1';
export type VideoResolution = '720p' | '1080p';
export type VideoQuality = 'standard' | 'high';
export type TransitionType = 'none' | 'fade' | 'cross-dissolve';

export type VideoSourceScope =
  | { readonly kind: 'all' }
  | { readonly kind: 'collection'; readonly collectionId: CollectionId }
  | {
      readonly kind: 'month';
      readonly year: number;
      readonly month: number;
      readonly collectionId?: CollectionId;
    }
  | { readonly kind: 'year'; readonly year: number; readonly collectionId?: CollectionId }
  | {
      readonly kind: 'dateRange';
      readonly startDate: LocalDate;
      readonly endDate: LocalDate;
      readonly collectionId?: CollectionId;
    };

export interface TransitionConfig {
  readonly type: TransitionType;
  readonly durationMs: number;
}

export interface MusicConfig {
  readonly trackId: string | null;
  readonly volume: number; // 0 to 1
}

export interface TitleCardConfig {
  readonly openingTitle: string;
  readonly openingSubtitle: string | null;
  readonly closingMessage: string;
  readonly durationMs: number;
}

export interface VideoConfig {
  readonly aspectRatio: VideoAspectRatio;
  readonly resolution: VideoResolution;
  readonly quality: VideoQuality;
  readonly defaultPhotoDurationMs: number;
  readonly transition: TransitionConfig;
  readonly kenBurnsEnabled: boolean;
  readonly showDateLabels: boolean;
  readonly showTitleCards: boolean;
  readonly titleCards?: TitleCardConfig;
  readonly music: MusicConfig;
}

export interface VideoProject {
  readonly id: string;
  readonly name: string;
  readonly projectType: VideoProjectType;
  readonly sourceScope: VideoSourceScope;
  readonly config: VideoConfig;
  readonly status: VideoProjectStatus;
  readonly exportProgress: number; // 0 to 1
  readonly exportedAssetId: MediaAssetId | null;
  readonly lastError: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface VideoProjectItem {
  readonly id: string;
  readonly videoProjectId: string;
  readonly photoId: PhotoId;
  readonly sortOrder: number;
  readonly durationMs: number;
  readonly excluded: boolean;
  readonly captionOverride: string | null;
}

export const DEFAULT_VIDEO_CONFIG: VideoConfig = {
  aspectRatio: '9:16',
  resolution: '1080p',
  quality: 'high',
  defaultPhotoDurationMs: 2500,
  transition: {
    type: 'cross-dissolve',
    durationMs: 500,
  },
  kenBurnsEnabled: true,
  showDateLabels: true,
  showTitleCards: true,
  music: {
    trackId: null,
    volume: 0.7,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function validateVideoConfig(config: VideoConfig): VideoConfig {
  const defaultPhotoDurationMs = Math.round(clamp(config.defaultPhotoDurationMs, 500, 15000));
  const maxTransitionMs = Math.floor(defaultPhotoDurationMs / 2);
  const transitionDurationMs =
    config.transition.type === 'none'
      ? 0
      : Math.round(clamp(config.transition.durationMs, 0, maxTransitionMs));

  return {
    aspectRatio: config.aspectRatio,
    resolution: config.resolution,
    quality: config.quality,
    defaultPhotoDurationMs,
    transition: {
      type: config.transition.type,
      durationMs: transitionDurationMs,
    },
    kenBurnsEnabled: config.kenBurnsEnabled,
    showDateLabels: config.showDateLabels,
    showTitleCards: config.showTitleCards,
    ...(config.titleCards
      ? {
          titleCards: {
            openingTitle: config.titleCards.openingTitle.trim() || 'Memory Video',
            openingSubtitle: config.titleCards.openingSubtitle?.trim() || null,
            closingMessage: config.titleCards.closingMessage.trim() || 'DailyFrame',
            durationMs: Math.round(clamp(config.titleCards.durationMs, 500, 10000)),
          },
        }
      : {}),
    music: {
      trackId: config.music.trackId,
      volume: clamp(config.music.volume, 0, 1),
    },
  };
}

export function getOutputDimensions(
  aspectRatio: VideoAspectRatio,
  resolution: VideoResolution,
): { readonly width: number; readonly height: number } {
  const base = resolution === '1080p' ? 1080 : 720;
  switch (aspectRatio) {
    case '16:9':
      return { width: resolution === '1080p' ? 1920 : 1280, height: base };
    case '9:16':
      return { width: base, height: resolution === '1080p' ? 1920 : 1280 };
    case '1:1':
      return { width: base, height: base };
  }
}
