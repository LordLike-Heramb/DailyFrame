import type { DatabaseExecutor } from '@/data/database/types';
import { PersistenceError } from '@/domain/errors/PersistenceError';
import {
  DEFAULT_VIDEO_CONFIG,
  validateVideoConfig,
  type VideoConfig,
  type VideoProject,
  type VideoProjectItem,
  type VideoProjectStatus,
  type VideoProjectType,
  type VideoSourceScope,
} from '@/domain/studio/video/VideoProject';
import {
  asMediaAssetId,
  asPhotoId,
  generateId,
  type MediaAssetId,
  type PhotoId,
} from '@/domain/value-objects/Id';

interface VideoProjectRow {
  id: string;
  name: string;
  project_type: VideoProjectType;
  source_scope_json: string;
  config_json: string;
  status: VideoProjectStatus;
  export_progress: number;
  exported_asset_id: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

interface VideoProjectItemRow {
  id: string;
  video_project_id: string;
  photo_id: string;
  sort_order: number;
  duration_ms: number;
  excluded: number;
  caption_override: string | null;
}

function mapRowToVideoProject(row: VideoProjectRow): VideoProject {
  return {
    id: row.id,
    name: row.name,
    projectType: row.project_type,
    sourceScope: JSON.parse(row.source_scope_json) as VideoSourceScope,
    config: JSON.parse(row.config_json) as VideoConfig,
    status: row.status,
    exportProgress: row.export_progress,
    exportedAssetId: row.exported_asset_id ? asMediaAssetId(row.exported_asset_id) : null,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRowToVideoProjectItem(row: VideoProjectItemRow): VideoProjectItem {
  return {
    id: row.id,
    videoProjectId: row.video_project_id,
    photoId: asPhotoId(row.photo_id),
    sortOrder: row.sort_order,
    durationMs: row.duration_ms,
    excluded: row.excluded === 1,
    captionOverride: row.caption_override,
  };
}

export interface CreateVideoProjectInput {
  readonly name: string;
  readonly projectType: VideoProjectType;
  readonly sourceScope: VideoSourceScope;
  readonly config?: VideoConfig;
}

export class VideoProjectRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async create(input: CreateVideoProjectInput): Promise<VideoProject> {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new PersistenceError('VALIDATION_ERROR', 'Video project name cannot be empty');
    }

    const id = generateId();
    const now = new Date().toISOString();
    const validatedConfig = validateVideoConfig(input.config ?? DEFAULT_VIDEO_CONFIG);

    await this.db.runAsync(
      `INSERT INTO video_projects (
        id, name, project_type, source_scope_json, config_json,
        status, export_progress, exported_asset_id, last_error, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'draft', 0, NULL, NULL, ?, ?);`,
      [
        id,
        trimmedName,
        input.projectType,
        JSON.stringify(input.sourceScope),
        JSON.stringify(validatedConfig),
        now,
        now,
      ],
    );

    const created = await this.findById(id);
    if (!created) {
      throw new PersistenceError('STORAGE_ERROR', `Failed to read back video project ${id}`);
    }
    return created;
  }

  async findById(id: string): Promise<VideoProject | null> {
    const row = await this.db.getFirstAsync<VideoProjectRow>(
      'SELECT * FROM video_projects WHERE id = ?;',
      [id],
    );
    return row ? mapRowToVideoProject(row) : null;
  }

  async listAll(): Promise<VideoProject[]> {
    const rows = await this.db.getAllAsync<VideoProjectRow>(
      'SELECT * FROM video_projects ORDER BY updated_at DESC;',
    );
    return rows.map(mapRowToVideoProject);
  }

  async setItems(
    videoProjectId: string,
    items: readonly {
      readonly photoId: PhotoId;
      readonly durationMs: number;
      readonly excluded?: boolean;
      readonly captionOverride?: string | null;
    }[],
  ): Promise<VideoProjectItem[]> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync('DELETE FROM video_project_items WHERE video_project_id = ?;', [
        videoProjectId,
      ]);
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item) {
          continue;
        }
        await this.db.runAsync(
          `INSERT INTO video_project_items (
            id, video_project_id, photo_id, sort_order, duration_ms, excluded, caption_override
          ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            generateId(),
            videoProjectId,
            item.photoId,
            i,
            item.durationMs,
            item.excluded ? 1 : 0,
            item.captionOverride ?? null,
          ],
        );
      }
      await this.db.runAsync('UPDATE video_projects SET updated_at = ? WHERE id = ?;', [
        new Date().toISOString(),
        videoProjectId,
      ]);
    });

    return this.listItems(videoProjectId);
  }

  async listItems(videoProjectId: string): Promise<VideoProjectItem[]> {
    const rows = await this.db.getAllAsync<VideoProjectItemRow>(
      'SELECT * FROM video_project_items WHERE video_project_id = ? ORDER BY sort_order ASC;',
      [videoProjectId],
    );
    return rows.map(mapRowToVideoProjectItem);
  }

  async setItemExcluded(
    videoProjectId: string,
    photoId: PhotoId,
    excluded: boolean,
  ): Promise<void> {
    await this.db.runAsync(
      'UPDATE video_project_items SET excluded = ? WHERE video_project_id = ? AND photo_id = ?;',
      [excluded ? 1 : 0, videoProjectId, photoId],
    );
  }

  async updateStatus(
    id: string,
    status: VideoProjectStatus,
    options?: {
      readonly exportProgress?: number;
      readonly exportedAssetId?: MediaAssetId | null;
      readonly lastError?: string | null;
    },
  ): Promise<void> {
    await this.db.runAsync(
      `UPDATE video_projects
       SET status = ?,
           export_progress = COALESCE(?, export_progress),
           exported_asset_id = COALESCE(?, exported_asset_id),
           last_error = ?,
           updated_at = ?
       WHERE id = ?;`,
      [
        status,
        options?.exportProgress ?? null,
        options?.exportedAssetId ?? null,
        options?.lastError ?? null,
        new Date().toISOString(),
        id,
      ],
    );
  }

  async updateConfig(id: string, config: VideoConfig): Promise<void> {
    const validated = validateVideoConfig(config);
    await this.db.runAsync(
      'UPDATE video_projects SET config_json = ?, updated_at = ? WHERE id = ?;',
      [JSON.stringify(validated), new Date().toISOString(), id],
    );
  }

  async replaceItemPhoto(
    videoProjectId: string,
    oldPhotoId: PhotoId,
    newPhotoId: PhotoId,
  ): Promise<void> {
    await this.db.runAsync(
      'UPDATE video_project_items SET photo_id = ? WHERE video_project_id = ? AND photo_id = ?;',
      [newPhotoId, videoProjectId, oldPhotoId],
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM video_projects WHERE id = ?;', [id]);
  }
}
