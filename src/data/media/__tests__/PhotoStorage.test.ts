import { PersistenceError } from '@/domain/errors/PersistenceError';
import { asMediaAssetId } from '@/domain/value-objects/Id';

import { PhotoStorage, type FileSystemAdapter } from '../PhotoStorage';

jest.mock('expo-file-system', () => ({
  Directory: jest.fn(),
  File: jest.fn(),
  Paths: { document: { uri: 'file:///app-docs' } },
}));

class InMemoryFileSystem implements FileSystemAdapter {
  readonly files = new Map<string, number>();
  shouldFailCopy = false;

  async ensureDirectory(): Promise<void> {}

  async exists(filePath: string): Promise<boolean> {
    return this.files.has(filePath);
  }

  async getSize(filePath: string): Promise<number> {
    return this.files.get(filePath) ?? 0;
  }

  async copyFile(fromUri: string, toPath: string): Promise<void> {
    if (this.shouldFailCopy) {
      throw new Error('Disk full');
    }
    this.files.set(toPath, this.files.get(fromUri) ?? 4096);
  }

  async moveFile(fromPath: string, toPath: string): Promise<void> {
    const size = this.files.get(fromPath);
    if (size === undefined) {
      throw new Error('Missing temp file');
    }
    this.files.delete(fromPath);
    this.files.set(toPath, size);
  }

  async deleteFile(filePath: string): Promise<void> {
    this.files.delete(filePath);
  }

  async listFiles(dirPath: string): Promise<string[]> {
    const prefix = dirPath.endsWith('/') ? dirPath : `${dirPath}/`;
    const names: string[] = [];
    for (const key of this.files.keys()) {
      if (key.startsWith(prefix)) {
        names.push(key.slice(prefix.length));
      }
    }
    return names;
  }

  async computeSha256(filePath: string): Promise<string> {
    return `sha256:${filePath}`;
  }
}

describe('PhotoStorage', () => {
  it('saves an original atomically and returns relativePath and byteSize', async () => {
    const fs = new InMemoryFileSystem();
    const storage = new PhotoStorage(fs, 'file:///app-docs');
    const assetId = asMediaAssetId('asset-123');

    const result = await storage.saveOriginal('file:///picker/photo.jpg', assetId, '.JPG');
    expect(result).toEqual({
      relativePath: 'media/originals/asset-123.jpg',
      byteSize: 4096,
    });
    expect(fs.files.has('file:///app-docs/media/originals/asset-123.jpg')).toBe(true);
    expect(fs.files.has('file:///app-docs/media/originals/asset-123.jpg.tmp')).toBe(false);
  });

  it('never silently overwrites an existing original', async () => {
    const fs = new InMemoryFileSystem();
    fs.files.set('file:///app-docs/media/originals/asset-123.jpg', 100);
    const storage = new PhotoStorage(fs, 'file:///app-docs');

    await expect(
      storage.saveOriginal('file:///picker/photo.jpg', asMediaAssetId('asset-123'), 'jpg'),
    ).rejects.toThrow(PersistenceError);
  });

  it('cleans up temp file and throws STORAGE_ERROR when copy fails', async () => {
    const fs = new InMemoryFileSystem();
    fs.shouldFailCopy = true;
    const storage = new PhotoStorage(fs, 'file:///app-docs');

    await expect(
      storage.saveOriginal('file:///picker/photo.jpg', asMediaAssetId('asset-123'), 'jpg'),
    ).rejects.toThrow(PersistenceError);
    expect(fs.files.has('file:///app-docs/media/originals/asset-123.jpg.tmp')).toBe(false);
  });
});
