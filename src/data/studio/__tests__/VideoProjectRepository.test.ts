import type { DatabaseExecutor } from '@/data/database/types';
import { asPhotoId } from '@/domain/value-objects/Id';

import { VideoProjectRepository } from '../VideoProjectRepository';

let mockIdCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `uuid-${++mockIdCounter}`,
}));

function createMockVideoDb(): DatabaseExecutor {
  const projects = new Map<string, Record<string, unknown>>();
  const items = new Map<string, Record<string, unknown>>();

  return {
    execAsync: async () => undefined,
    withTransactionAsync: async (fn) => fn(),
    runAsync: async (sql, params = []) => {
      if (sql.startsWith('INSERT INTO video_projects')) {
        const [id, name, project_type, source_scope_json, config_json, created_at, updated_at] =
          params as string[];
        if (id) {
          projects.set(id, {
            id,
            name,
            project_type,
            source_scope_json,
            config_json,
            status: 'draft',
            export_progress: 0,
            exported_asset_id: null,
            last_error: null,
            created_at,
            updated_at,
          });
        }
      } else if (sql.startsWith('DELETE FROM video_project_items WHERE video_project_id = ?')) {
        const [projectId] = params as string[];
        for (const [key, row] of items.entries()) {
          if (row.video_project_id === projectId) {
            items.delete(key);
          }
        }
      } else if (sql.startsWith('INSERT INTO video_project_items')) {
        const [
          id,
          video_project_id,
          photo_id,
          sort_order,
          duration_ms,
          excluded,
          caption_override,
        ] = params;
        if (typeof id === 'string') {
          items.set(id, {
            id,
            video_project_id,
            photo_id,
            sort_order,
            duration_ms,
            excluded,
            caption_override,
          });
        }
      } else if (sql.startsWith('UPDATE video_project_items SET excluded = ?')) {
        const [excluded, projectId, photoId] = params;
        for (const row of items.values()) {
          if (row.video_project_id === projectId && row.photo_id === photoId) {
            row.excluded = excluded;
          }
        }
      }
      return { changes: 1, lastInsertRowId: 1 };
    },
    getFirstAsync: async <T>(sql: string, params: readonly unknown[] = []): Promise<T | null> => {
      if (sql.startsWith('SELECT * FROM video_projects WHERE id = ?')) {
        const [id] = params as string[];
        return (id ? projects.get(id) : null) as T | null;
      }
      return null;
    },
    getAllAsync: async <T>(sql: string, params: readonly unknown[] = []): Promise<T[]> => {
      if (sql.startsWith('SELECT * FROM video_project_items WHERE video_project_id = ?')) {
        const [projectId] = params as string[];
        return Array.from(items.values())
          .filter((row) => row.video_project_id === projectId)
          .sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) as T[];
      }
      return [];
    },
  };
}

describe('VideoProjectRepository persistence & isolation', () => {
  it('persists video project state across repository re-instantiation and isolates exclusions', async () => {
    const db = createMockVideoDb();
    const videoRepo = new VideoProjectRepository(db);
    const photoId = asPhotoId('photo-1');

    const projectA = await videoRepo.create({
      name: 'Project A',
      projectType: 'chronological',
      sourceScope: { kind: 'all' },
    });
    const projectB = await videoRepo.create({
      name: 'Project B',
      projectType: 'highlight',
      sourceScope: { kind: 'all' },
    });

    await videoRepo.setItems(projectA.id, [{ photoId, durationMs: 2500 }]);
    await videoRepo.setItems(projectB.id, [{ photoId, durationMs: 3000 }]);

    // Exclude photo only in Project A
    await videoRepo.setItemExcluded(projectA.id, photoId, true);

    // Simulate app restart by creating a new VideoProjectRepository instance on the same DB
    const reopenedRepo = new VideoProjectRepository(db);
    const reloadedA = await reopenedRepo.findById(projectA.id);
    const reloadedB = await reopenedRepo.findById(projectB.id);
    const itemsA = await reopenedRepo.listItems(projectA.id);
    const itemsB = await reopenedRepo.listItems(projectB.id);

    expect(reloadedA?.name).toBe('Project A');
    expect(reloadedB?.name).toBe('Project B');
    expect(itemsA[0]?.excluded).toBe(true);
    expect(itemsB[0]?.excluded).toBe(false);
  });
});
