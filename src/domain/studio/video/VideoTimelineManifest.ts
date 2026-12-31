import type { PhotoId } from '@/domain/value-objects/Id';
import type { LocalDate } from '@/domain/value-objects/LocalDate';

import type { MusicConfig, TransitionConfig, VideoQuality } from './VideoProject';

export const TIMELINE_MANIFEST_VERSION = 1 as const;

export interface KenBurnsMotion {
  readonly startScale: number;
  readonly endScale: number;
  readonly startOffsetX: number; // -0.1 to 0.1
  readonly startOffsetY: number; // -0.1 to 0.1
  readonly endOffsetX: number;
  readonly endOffsetY: number;
}

export interface VideoTimelinePhotoSegment {
  readonly kind: 'photo';
  readonly photoId: PhotoId;
  readonly sourceUri: string;
  readonly assignedLocalDate: LocalDate;
  readonly dateLabel: string | null;
  readonly startMs: number;
  readonly durationMs: number;
  readonly scaleMode: 'cover' | 'contain';
  readonly transitionIn: TransitionConfig;
  readonly kenBurns: KenBurnsMotion | null;
}

export interface VideoTimelineTitleCard {
  readonly kind: 'titleCard';
  readonly title: string;
  readonly subtitle: string | null;
  readonly startMs: number;
  readonly durationMs: number;
  readonly transitionIn: TransitionConfig;
}

export type VideoTimelineSegment = VideoTimelinePhotoSegment | VideoTimelineTitleCard;

export interface VideoTimelineManifest {
  readonly version: typeof TIMELINE_MANIFEST_VERSION;
  readonly projectId: string;
  readonly width: number;
  readonly height: number;
  readonly fps: 30;
  readonly quality: VideoQuality;
  readonly backgroundColor: string;
  readonly totalDurationMs: number;
  readonly segments: readonly VideoTimelineSegment[];
  readonly music: {
    readonly audioUri: string | null;
    readonly volume: number;
  } & Pick<MusicConfig, 'trackId'>;
}
