import type { Photo } from '@/domain/entities/Photo';
import type { PhotoId } from '@/domain/value-objects/Id';

import {
  getOutputDimensions,
  validateVideoConfig,
  type VideoProject,
  type VideoProjectItem,
} from './VideoProject';
import {
  TIMELINE_MANIFEST_VERSION,
  type KenBurnsMotion,
  type VideoTimelineManifest,
  type VideoTimelineSegment,
} from './VideoTimelineManifest';

export interface TimelineBuildInput {
  readonly project: VideoProject;
  readonly items: readonly VideoProjectItem[];
  readonly photosById: ReadonlyMap<PhotoId, Photo>;
  readonly sourceUrisByPhotoId: ReadonlyMap<PhotoId, string>;
  readonly musicAudioUri?: string | null;
}

function buildDefaultKenBurns(index: number): KenBurnsMotion {
  const zoomIn = index % 2 === 0;
  return zoomIn
    ? {
        startScale: 1.0,
        endScale: 1.08,
        startOffsetX: -0.02,
        startOffsetY: 0,
        endOffsetX: 0.02,
        endOffsetY: 0,
      }
    : {
        startScale: 1.08,
        endScale: 1.0,
        startOffsetX: 0.02,
        startOffsetY: 0,
        endOffsetX: -0.02,
        endOffsetY: 0,
      };
}

export function buildTimelineManifest(input: TimelineBuildInput): VideoTimelineManifest {
  const config = validateVideoConfig(input.project.config);
  const { width, height } = getOutputDimensions(config.aspectRatio, config.resolution);

  const activeItems = input.items
    .filter((item) => !item.excluded)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const segments: VideoTimelineSegment[] = [];
  let cursorMs = 0;

  const resolvedItems = activeItems.filter((item) => {
    const photo = input.photosById.get(item.photoId);
    const sourceUri = input.sourceUrisByPhotoId.get(item.photoId);
    return Boolean(photo && sourceUri);
  });

  if (resolvedItems.length === 0) {
    return {
      version: TIMELINE_MANIFEST_VERSION,
      projectId: input.project.id,
      width,
      height,
      fps: 30,
      quality: config.quality,
      backgroundColor: '#000000',
      totalDurationMs: 0,
      segments: [],
      music: {
        trackId: config.music.trackId,
        audioUri: input.musicAudioUri ?? null,
        volume: config.music.volume,
      },
    };
  }

  if (config.showTitleCards) {
    const titleDurationMs = config.titleCards?.durationMs ?? 2000;
    segments.push({
      kind: 'titleCard',
      title: config.titleCards?.openingTitle ?? input.project.name,
      subtitle:
        config.titleCards?.openingSubtitle !== undefined
          ? config.titleCards.openingSubtitle
          : `${resolvedItems.length} ${resolvedItems.length === 1 ? 'memory' : 'memories'}`,
      startMs: cursorMs,
      durationMs: titleDurationMs,
      transitionIn: { type: 'fade', durationMs: 400 },
    });
    cursorMs += titleDurationMs;
  }

  for (let i = 0; i < resolvedItems.length; i++) {
    const item = resolvedItems[i];
    if (!item) {
      continue;
    }
    const photo = input.photosById.get(item.photoId);
    const sourceUri = input.sourceUrisByPhotoId.get(item.photoId);
    if (!photo || !sourceUri) {
      continue;
    }

    const durationMs =
      Number.isFinite(item.durationMs) && item.durationMs >= 500
        ? Math.min(15000, Math.round(item.durationMs))
        : config.defaultPhotoDurationMs;
    const transitionDurationMs =
      i === 0 && !config.showTitleCards ? 0 : config.transition.durationMs;

    segments.push({
      kind: 'photo',
      photoId: photo.id,
      sourceUri,
      assignedLocalDate: photo.assignedLocalDate,
      dateLabel: config.showDateLabels ? photo.assignedLocalDate : null,
      startMs: cursorMs,
      durationMs,
      scaleMode: 'cover',
      transitionIn: {
        type: transitionDurationMs > 0 ? config.transition.type : 'none',
        durationMs: transitionDurationMs,
      },
      kenBurns: config.kenBurnsEnabled ? buildDefaultKenBurns(i) : null,
    });

    cursorMs += durationMs;
  }

  if (config.showTitleCards && activeItems.length > 0) {
    const closingDurationMs = config.titleCards?.durationMs ?? 1500;
    segments.push({
      kind: 'titleCard',
      title: config.titleCards?.closingMessage ?? 'DailyFrame',
      subtitle: input.project.name,
      startMs: cursorMs,
      durationMs: closingDurationMs,
      transitionIn: { type: 'fade', durationMs: 400 },
    });
    cursorMs += closingDurationMs;
  }

  return {
    version: TIMELINE_MANIFEST_VERSION,
    projectId: input.project.id,
    width,
    height,
    fps: 30,
    quality: config.quality,
    backgroundColor: '#000000',
    totalDurationMs: cursorMs,
    segments,
    music: {
      trackId: config.music.trackId,
      audioUri: input.musicAudioUri ?? null,
      volume: config.music.volume,
    },
  };
}
