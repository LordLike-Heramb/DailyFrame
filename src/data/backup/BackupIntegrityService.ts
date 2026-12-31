import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';

import {
  isValidArchiveEntryPath,
  isValidRelativeMediaPath,
  type BackupManifest,
} from '@/domain/backup/BackupManifest';
import { PersistenceError } from '@/domain/errors/PersistenceError';

export interface ChecksumProvider {
  computeSha256FromBytes(bytes: Uint8Array): Promise<string>;
  computeSha256FromFile(filePath: string): Promise<string>;
}

export class ExpoChecksumProvider implements ChecksumProvider {
  async computeSha256FromBytes(bytes: Uint8Array): Promise<string> {
    const digest = await Crypto.digest(
      Crypto.CryptoDigestAlgorithm.SHA256,
      bytes as Uint8Array<ArrayBuffer>,
    );
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async computeSha256FromFile(filePath: string): Promise<string> {
    const file = new File(filePath);
    const bytes = await file.bytes();
    return this.computeSha256FromBytes(bytes);
  }
}

export class BackupIntegrityService {
  constructor(private readonly checksumProvider: ChecksumProvider = new ExpoChecksumProvider()) {}

  async computeBytesSha256(bytes: Uint8Array): Promise<string> {
    return this.checksumProvider.computeSha256FromBytes(bytes);
  }

  async computeFileSha256(filePath: string): Promise<string> {
    return this.checksumProvider.computeSha256FromFile(filePath);
  }

  async verifyFileSha256(filePath: string, expectedSha256: string): Promise<boolean> {
    const actual = await this.checksumProvider.computeSha256FromFile(filePath);
    return actual.toLowerCase() === expectedSha256.toLowerCase();
  }

  validateEntryPath(entryPath: string): void {
    if (!isValidArchiveEntryPath(entryPath)) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        `Unsafe or unexpected archive entry path: ${entryPath}`,
      );
    }
  }

  validateMediaRelativePath(relativePath: string): void {
    if (!isValidRelativeMediaPath(relativePath)) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        `Unsafe or invalid media relative path: ${relativePath}`,
      );
    }
  }

  async verifyManifestChecksums(
    manifest: BackupManifest,
    stagingDir: string,
    onProgress?: (completed: number, total: number) => void,
  ): Promise<void> {
    const normalizedStaging = stagingDir.endsWith('/') ? stagingDir.slice(0, -1) : stagingDir;
    const total = 1 + manifest.media.length;
    let completed = 0;

    const dbPath = `${normalizedStaging}/${manifest.database.path}`;
    const dbValid = await this.verifyFileSha256(dbPath, manifest.database.sha256);
    if (!dbValid) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        'Database snapshot checksum verification failed',
      );
    }
    completed += 1;
    onProgress?.(completed, total);

    for (const media of manifest.media) {
      this.validateMediaRelativePath(media.relativePath);
      const mediaPath = `${normalizedStaging}/${media.relativePath}`;
      const valid = await this.verifyFileSha256(mediaPath, media.sha256);
      if (!valid) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Checksum mismatch for media file: ${media.relativePath}`,
        );
      }
      completed += 1;
      onProgress?.(completed, total);
    }
  }
}
