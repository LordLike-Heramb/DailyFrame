import type { Photo } from '@/domain/entities/Photo';
import { asCollectionId, asMediaAssetId, asPhotoId } from '@/domain/value-objects/Id';
import { parseLocalDate } from '@/domain/value-objects/LocalDate';

import { buildTimelineManifest } from '../TimelineBuilder';
import { DEFAULT_VIDEO_CONFIG, type VideoProject, type VideoProjectItem } from '../VideoProject';
import { filterPhotosByScope } from '../VideoSelectionEngine';

function makePhoto(id: string, collectionId: string, date: string, capturedAtUtc: string): Photo {
  return {
    id: asPhotoId(id),
    collectionId: asCollectionId(collectionId),
    originalAssetId: asMediaAssetId(`asset-${id}`),
    assignedLocalDate: parseLocalDate(date),
    capturedAtUtc,
    captureTimezoneOffsetMinutes: 0,
    importSource: 'gallery',
    width: 1080,
    height: 1920,
    createdAt: capturedAtUtc,
    updatedAt: capturedAtUtc,
  };
}

describe('VideoSelectionEngine & TimelineBuilder', () => {
  const photos: Photo[] = [
    makePhoto('p2', 'c1', '2026-01-15', '2026-01-15T12:00:00.000Z'),
    makePhoto('p1', 'c1', '2026-01-10', '2026-01-10T09:00:00.000Z'),
    makePhoto('p3', 'c2', '2026-02-01', '2026-02-01T10:00:00.000Z'),
  ];

  it('filters by collection, month, year, and dateRange and sorts chronologically', () => {
    expect(filterPhotosByScope(photos, { kind: 'all' }).map((p) => p.id)).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
    expect(
      filterPhotosByScope(photos, { kind: 'collection', collectionId: asCollectionId('c1') }).map(
        (p) => p.id,
      ),
    ).toEqual(['p1', 'p2']);
    expect(
      filterPhotosByScope(photos, { kind: 'month', year: 2026, month: 1 }).map((p) => p.id),
    ).toEqual(['p1', 'p2']);
    expect(
      filterPhotosByScope(photos, {
        kind: 'dateRange',
        startDate: parseLocalDate('2026-01-12'),
        endDate: parseLocalDate('2026-02-05'),
      }).map((p) => p.id),
    ).toEqual(['p2', 'p3']);
  });

  it('respects project-scoped exclusions without mutating source photos', () => {
    const excluded = new Set([asPhotoId('p2')]);
    const result = filterPhotosByScope(photos, { kind: 'all' }, excluded);
    expect(result.map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(photos).toHaveLength(3);
  });

  it('builds a deterministic timeline manifest with title card and photo segments', () => {
    const project: VideoProject = {
      id: 'vp-1',
      name: 'January Memories',
      projectType: 'chronological',
      sourceScope: { kind: 'month', year: 2026, month: 1 },
      config: DEFAULT_VIDEO_CONFIG,
      status: 'draft',
      exportProgress: 0,
      exportedAssetId: null,
      lastError: null,
      createdAt: '2026-01-20T00:00:00.000Z',
      updatedAt: '2026-01-20T00:00:00.000Z',
    };

    const items: VideoProjectItem[] = [
      {
        id: 'i1',
        videoProjectId: 'vp-1',
        photoId: asPhotoId('p1'),
        sortOrder: 0,
        durationMs: 2500,
        excluded: false,
        captionOverride: null,
      },
      {
        id: 'i2',
        videoProjectId: 'vp-1',
        photoId: asPhotoId('p2'),
        sortOrder: 1,
        durationMs: 2500,
        excluded: true,
        captionOverride: null,
      },
    ];

    const photosById = new Map(photos.map((p) => [p.id, p]));
    const sourceUrisByPhotoId = new Map(photos.map((p) => [p.id, `file:///originals/${p.id}.jpg`]));

    const manifest = buildTimelineManifest({
      project,
      items,
      photosById,
      sourceUrisByPhotoId,
    });

    expect(manifest.version).toBe(1);
    expect(manifest.width).toBe(1080);
    expect(manifest.height).toBe(1920);
    expect(manifest.segments).toHaveLength(3);
    expect(manifest.segments[0]?.kind).toBe('titleCard');
    expect(manifest.segments[1]?.kind).toBe('photo');
    expect(manifest.segments[2]?.kind).toBe('titleCard');
    expect(manifest.totalDurationMs).toBe(6000);
  });

  it('returns empty manifest when no active items resolve', () => {
    const project: VideoProject = {
      id: 'vp-empty',
      name: 'Empty',
      projectType: 'chronological',
      sourceScope: { kind: 'all' },
      config: DEFAULT_VIDEO_CONFIG,
      status: 'draft',
      exportProgress: 0,
      exportedAssetId: null,
      lastError: null,
      createdAt: '2026-01-20T00:00:00.000Z',
      updatedAt: '2026-01-20T00:00:00.000Z',
    };

    const manifest = buildTimelineManifest({
      project,
      items: [],
      photosById: new Map(),
      sourceUrisByPhotoId: new Map(),
    });

    expect(manifest.segments).toHaveLength(0);
    expect(manifest.totalDurationMs).toBe(0);
  });

  it('falls back to defaultPhotoDurationMs when item duration is invalid', () => {
    const project: VideoProject = {
      id: 'vp-invalid',
      name: 'Invalid Duration',
      projectType: 'chronological',
      sourceScope: { kind: 'all' },
      config: { ...DEFAULT_VIDEO_CONFIG, showTitleCards: false, defaultPhotoDurationMs: 3000 },
      status: 'draft',
      exportProgress: 0,
      exportedAssetId: null,
      lastError: null,
      createdAt: '2026-01-20T00:00:00.000Z',
      updatedAt: '2026-01-20T00:00:00.000Z',
    };

    const items: VideoProjectItem[] = [
      {
        id: 'i1',
        videoProjectId: 'vp-invalid',
        photoId: asPhotoId('p1'),
        sortOrder: 0,
        durationMs: -500,
        excluded: false,
        captionOverride: null,
      },
    ];

    const photosById = new Map(photos.map((p) => [p.id, p]));
    const sourceUrisByPhotoId = new Map(photos.map((p) => [p.id, `file:///originals/${p.id}.jpg`]));

    const manifest = buildTimelineManifest({
      project,
      items,
      photosById,
      sourceUrisByPhotoId,
    });

    expect(manifest.segments).toHaveLength(1);
    expect(manifest.totalDurationMs).toBe(3000);
  });
});
