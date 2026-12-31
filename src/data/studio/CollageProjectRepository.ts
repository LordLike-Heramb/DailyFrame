import {
  validateCollageParameters,
  type CollageParameters,
  type CollageProject,
} from '@/domain/studio/CollageProject';
import { asMediaAssetId, generateId, type MediaAssetId } from '@/domain/value-objects/Id';

import type { DatabaseExecutor } from '../database/types';

interface CollageProjectRow {
  id: string;
  name: string | null;
  layout_id: string;
  params_json: string;
  exported_asset_id: string | null;
  created_at: string;
  updated_at: string;
}

function mapRowToCollageProject(row: CollageProjectRow): CollageProject {
  const parsed = JSON.parse(row.params_json) as CollageParameters;
  return {
    id: row.id,
    name: row.name,
    params: validateCollageParameters(parsed),
    exportedAssetId: row.exported_asset_id ? asMediaAssetId(row.exported_asset_id) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CollageProjectRepository {
  constructor(private readonly db: DatabaseExecutor) {}

  async findById(id: string): Promise<CollageProject | null> {
    const row = await this.db.getFirstAsync<CollageProjectRow>(
      'SELECT * FROM collage_projects WHERE id = ?;',
      [id],
    );
    return row ? mapRowToCollageProject(row) : null;
  }

  async listAll(): Promise<CollageProject[]> {
    const rows = await this.db.getAllAsync<CollageProjectRow>(
      'SELECT * FROM collage_projects ORDER BY updated_at DESC, id ASC;',
    );
    return rows.map(mapRowToCollageProject);
  }

  async save(input: {
    id?: string;
    name?: string | null;
    params: CollageParameters;
    exportedAssetId?: MediaAssetId | null;
  }): Promise<CollageProject> {
    const validated = validateCollageParameters(input.params);
    const now = new Date().toISOString();
    const existing = input.id ? await this.findById(input.id) : null;
    const id = existing ? existing.id : (input.id ?? generateId());
    const name = input.name !== undefined ? input.name : (existing?.name ?? null);
    const exportedAssetId =
      input.exportedAssetId !== undefined
        ? input.exportedAssetId
        : (existing?.exportedAssetId ?? null);
    const paramsJson = JSON.stringify(validated);

    if (existing) {
      await this.db.runAsync(
        `UPDATE collage_projects
         SET name = ?, layout_id = ?, params_json = ?, exported_asset_id = ?, updated_at = ?
         WHERE id = ?;`,
        [name, validated.layoutId, paramsJson, exportedAssetId, now, id],
      );
      return {
        id,
        name,
        params: validated,
        exportedAssetId,
        createdAt: existing.createdAt,
        updatedAt: now,
      };
    }

    await this.db.runAsync(
      `INSERT INTO collage_projects (
        id, name, layout_id, params_json, exported_asset_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [id, name, validated.layoutId, paramsJson, exportedAssetId, now, now],
    );

    return {
      id,
      name,
      params: validated,
      exportedAssetId,
      createdAt: now,
      updatedAt: now,
    };
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM collage_projects WHERE id = ?;', [id]);
  }
}
