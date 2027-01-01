import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';

import { PersistenceError } from '@/domain/errors/PersistenceError';
import type { MediaAssetId } from '@/domain/value-objects/Id';

export interface StoredMediaFile {
  readonly relativePath: string;
  readonly byteSize: number;
}

export interface FileSystemAdapter {
  ensureDirectory(dirPath: string): Promise<void>;
  exists(filePath: string): Promise<boolean>;
  getSize(filePath: string): Promise<number>;
  copyFile(fromUri: string, toPath: string): Promise<void>;
  moveFile(fromPath: string, toPath: string): Promise<void>;
  deleteFile(filePath: string): Promise<void>;
  listFiles(dirPath: string): Promise<string[]>;
  computeSha256(filePath: string): Promise<string>;
}

export class ExpoFileSystemAdapter implements FileSystemAdapter {
  async ensureDirectory(dirPath: string): Promise<void> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      dir.create({ intermediates: true });
    }
  }

  async exists(filePath: string): Promise<boolean> {
    return new File(filePath).exists;
  }

  async getSize(filePath: string): Promise<number> {
    const file = new File(filePath);
    if (file.size && file.size > 0) {
      return file.size;
    }
    const info = await LegacyFileSystem.getInfoAsync(filePath);
    return info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
  }

  async copyFile(fromUri: string, toPath: string): Promise<void> {
    if (fromUri.startsWith('content://')) {
      await LegacyFileSystem.copyAsync({ from: fromUri, to: toPath });
      return;
    }
    try {
      const source = new File(fromUri);
      const dest = new File(toPath);
      await source.copy(dest);
    } catch {
      await LegacyFileSystem.copyAsync({ from: fromUri, to: toPath });
    }
  }

  async moveFile(fromPath: string, toPath: string): Promise<void> {
    const source = new File(fromPath);
    const dest = new File(toPath);
    await source.move(dest);
  }

  async deleteFile(filePath: string): Promise<void> {
    const file = new File(filePath);
    if (file.exists) {
      file.delete();
    }
  }

  async listFiles(dirPath: string): Promise<string[]> {
    const dir = new Directory(dirPath);
    if (!dir.exists) {
      return [];
    }
    return dir.list().map((entry) => entry.name);
  }

  async computeSha256(filePath: string): Promise<string> {
    const file = new File(filePath);
    const bytes = await file.bytes();
    const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
}

export class PhotoStorage {
  private readonly originalsDir: string;

  constructor(
    private readonly fs: FileSystemAdapter = new ExpoFileSystemAdapter(),
    private readonly baseDir: string = Paths.document.uri,
  ) {
    const normalizedBase = this.baseDir.endsWith('/') ? this.baseDir.slice(0, -1) : this.baseDir;
    this.originalsDir = `${normalizedBase}/media/originals`;
  }

  getOriginalsDir(): string {
    return this.originalsDir;
  }

  resolveRelativePath(relativePath: string): string {
    const normalizedBase = this.baseDir.endsWith('/') ? this.baseDir.slice(0, -1) : this.baseDir;
    return `${normalizedBase}/${relativePath}`;
  }

  async computeChecksum(filePath: string): Promise<string> {
    return this.fs.computeSha256(filePath);
  }

  async listOriginalFiles(): Promise<string[]> {
    return this.fs.listFiles(this.originalsDir);
  }

  async fileExists(relativePath: string): Promise<boolean> {
    return this.fs.exists(this.resolveRelativePath(relativePath));
  }

  async getFileSize(relativePath: string): Promise<number> {
    return this.fs.getSize(this.resolveRelativePath(relativePath));
  }

  async deleteTempFile(filename: string): Promise<void> {
    if (!filename.endsWith('.tmp')) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        `Refusing to delete non-temporary file: ${filename}`,
      );
    }
    await this.fs.deleteFile(`${this.originalsDir}/${filename}`);
  }

  async deleteOriginalByRelativePath(relativePath: string): Promise<void> {
    await this.fs.deleteFile(this.resolveRelativePath(relativePath));
  }

  async saveOriginal(
    sourceUri: string,
    assetId: MediaAssetId,
    extension: string,
  ): Promise<StoredMediaFile> {
    const cleanExt = extension.replace(/^\./, '').toLowerCase();
    if (!/^[a-z0-9]{1,10}$/.test(cleanExt)) {
      throw new PersistenceError('VALIDATION_ERROR', `Invalid file extension: ${extension}`);
    }

    const relativePath = `media/originals/${assetId}.${cleanExt}`;
    const finalPath = `${this.originalsDir}/${assetId}.${cleanExt}`;
    const tempPath = `${this.originalsDir}/${assetId}.${cleanExt}.tmp`;

    await this.fs.ensureDirectory(this.originalsDir);

    if (await this.fs.exists(finalPath)) {
      throw new PersistenceError(
        'CONFLICT_ERROR',
        `Original asset already exists at ${relativePath}`,
      );
    }

    try {
      await this.fs.copyFile(sourceUri, tempPath);
      const copiedExists = await this.fs.exists(tempPath);
      const byteSize = await this.fs.getSize(tempPath);
      if (!copiedExists || byteSize <= 0) {
        throw new PersistenceError(
          'STORAGE_ERROR',
          `Copied file is missing or empty for asset ${assetId}`,
        );
      }

      await this.fs.moveFile(tempPath, finalPath);
      return { relativePath, byteSize };
    } catch (error) {
      await this.fs.deleteFile(tempPath).catch(() => undefined);
      if (error instanceof PersistenceError) {
        throw error;
      }
      throw new PersistenceError('STORAGE_ERROR', `Failed to store original asset ${assetId}`, {
        cause: error,
      });
    }
  }
}
