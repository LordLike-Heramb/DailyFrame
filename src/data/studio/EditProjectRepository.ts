import {
  validateEditParameters,
  type EditParameters,
  type EditProject,
} from '@/domain/studio/EditProject';
import { asPhotoId, generateId, type PhotoId } from '@/domain/value-objects/Id';

import type { DatabaseExecutor } from '../database/types';

interface EditProjectRow {
  id: string;
  photo_id: string;
  params_json: string;
  updated_at: string;
}

function mapRowToEditProject(row: EditProjectRow): EditProject {
  const parsed = JSON.parse(row.params_json) as EditParameters;
  return {
    id: row.id,
    photoId: asPhotoId(row.photo_id),
    params: validateEditParameters(parsed),
    updatedAt: row.updated_at,
  };
}

export class EditProjectRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async findByPhotoId(photoId: PhotoId): Promise<EditProject | null> {
    const row = await this.db.getFirstAsync<EditProjectRow>(
      'SELECT * FROM edit_projects WHERE photo_id = ?;',
      [photoId],
    );
    return row ? mapRowToEditProject(row) : null;
  }

  async saveForPhoto(photoId: PhotoId, params: EditParameters): Promise<EditProject> {
    const validated = validateEditParameters(params);
    const now = new Date().toISOString();
    const existing = await this.findByPhotoId(photoId);
    const id = existing ? existing.id : generateId();
    const paramsJson = JSON.stringify(validated);

    if (existing) {
      await this.db.runAsync(
        'UPDATE edit_projects SET params_json = ?, updated_at = ? WHERE id = ?;',
        [paramsJson, now, id],
      );
    } else {
      await this.db.runAsync(
        'INSERT INTO edit_projects (id, photo_id, params_json, updated_at) VALUES (?, ?, ?, ?);',
        [id, photoId, paramsJson, now],
      );
    }

    return {
      id,
      photoId,
      params: validated,
      updatedAt: now,
    };
  }

  async deleteByPhotoId(photoId: PhotoId): Promise<void> {
    await this.db.runAsync('DELETE FROM edit_projects WHERE photo_id = ?;', [photoId]);
  }
}
