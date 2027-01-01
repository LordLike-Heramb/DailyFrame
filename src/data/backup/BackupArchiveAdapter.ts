import { Directory, File, type FileHandle } from 'expo-file-system';

import {
  isValidArchiveEntryPath,
  validateBackupManifestStructure,
  type BackupManifest,
} from '@/domain/backup/BackupManifest';
import { PersistenceError } from '@/domain/errors/PersistenceError';

export interface ArchiveEntryInput {
  readonly entryPath: string;
  readonly sourceFilePath?: string;
  readonly bytes?: Uint8Array;
}

export interface ArchiveProgress {
  readonly completedEntries: number;
  readonly totalEntries: number;
  readonly currentEntry: string;
}

export interface BackupArchiveAdapter {
  createArchive(
    entries: readonly ArchiveEntryInput[],
    outputArchivePath: string,
    options?: {
      onProgress?: (progress: ArchiveProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<number>;

  inspectArchive(archivePath: string): Promise<{
    manifest: BackupManifest;
    entryCount: number;
    archiveByteSize: number;
  }>;

  extractAll(
    archivePath: string,
    stagingDir: string,
    options?: {
      onProgress?: (progress: ArchiveProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<void>;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    crc = (CRC32_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeUtf8(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

interface CentralDirectoryRecord {
  readonly nameBytes: Uint8Array;
  readonly crc: number;
  readonly size: number;
  readonly localHeaderOffset: number;
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new PersistenceError('VALIDATION_ERROR', 'Backup operation was cancelled');
  }
}

const MAX_ZIP_ENTRIES = 0xffff;
const MAX_ZIP_BYTES = 0xffffffff;

export class ZipStoreArchiveAdapter implements BackupArchiveAdapter {
  async createArchive(
    entries: readonly ArchiveEntryInput[],
    outputArchivePath: string,
    options?: {
      onProgress?: (progress: ArchiveProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<number> {
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new PersistenceError(
        'VALIDATION_ERROR',
        `Backup exceeds maximum supported entry count (${MAX_ZIP_ENTRIES}). ZIP64 is not supported.`,
      );
    }

    const centralRecords: CentralDirectoryRecord[] = [];
    const outFile = new File(outputArchivePath);
    outFile.create({ overwrite: true });
    const handle = outFile.open();
    let currentOffset = 0;
    try {
      for (let i = 0; i < entries.length; i++) {
        assertNotAborted(options?.signal);
        const entry = entries[i];
        if (!entry) continue;
        if (!isValidArchiveEntryPath(entry.entryPath)) {
          throw new PersistenceError(
            'VALIDATION_ERROR',
            `Invalid archive entry path: ${entry.entryPath}`,
          );
        }

        const data =
          entry.bytes ??
          (entry.sourceFilePath ? await new File(entry.sourceFilePath).bytes() : new Uint8Array(0));
        const nameBytes = encodeUtf8(entry.entryPath);
        const crc = crc32(data);
        const size = data.byteLength;

        if (size > MAX_ZIP_BYTES || currentOffset + 30 + nameBytes.length + size > MAX_ZIP_BYTES) {
          throw new PersistenceError(
            'VALIDATION_ERROR',
            'Backup exceeds the 4 GiB standard ZIP size limit. ZIP64 is not supported.',
          );
        }

        const localHeader = new Uint8Array(30 + nameBytes.length);
        const view = new DataView(localHeader.buffer);
        writeUint32LE(view, 0, 0x04034b50); // Local file header signature
        writeUint16LE(view, 4, 20); // Version needed
        writeUint16LE(view, 6, 0x0800); // UTF-8 flag
        writeUint16LE(view, 8, 0); // Store (no compression)
        writeUint16LE(view, 10, 0); // Mod time
        writeUint16LE(view, 12, 0); // Mod date
        writeUint32LE(view, 14, crc);
        writeUint32LE(view, 18, size);
        writeUint32LE(view, 22, size);
        writeUint16LE(view, 26, nameBytes.length);
        writeUint16LE(view, 28, 0); // Extra length
        localHeader.set(nameBytes, 30);

        centralRecords.push({
          nameBytes,
          crc,
          size,
          localHeaderOffset: currentOffset,
        });

        await handle.writeBytes(localHeader);
        await handle.writeBytes(data);
        currentOffset += localHeader.byteLength + data.byteLength;

        options?.onProgress?.({
          completedEntries: i + 1,
          totalEntries: entries.length,
          currentEntry: entry.entryPath,
        });
      }

      assertNotAborted(options?.signal);

      const centralDirStart = currentOffset;
      let centralDirSize = 0;

      for (const rec of centralRecords) {
        const cdHeader = new Uint8Array(46 + rec.nameBytes.length);
        const view = new DataView(cdHeader.buffer);
        writeUint32LE(view, 0, 0x02014b50); // Central directory signature
        writeUint16LE(view, 4, 20); // Version made by
        writeUint16LE(view, 6, 20); // Version needed
        writeUint16LE(view, 8, 0x0800); // UTF-8 flag
        writeUint16LE(view, 10, 0); // Store
        writeUint16LE(view, 12, 0);
        writeUint16LE(view, 14, 0);
        writeUint32LE(view, 16, rec.crc);
        writeUint32LE(view, 20, rec.size);
        writeUint32LE(view, 24, rec.size);
        writeUint16LE(view, 28, rec.nameBytes.length);
        writeUint16LE(view, 30, 0);
        writeUint16LE(view, 32, 0);
        writeUint16LE(view, 34, 0);
        writeUint16LE(view, 36, 0);
        writeUint32LE(view, 38, 0);
        writeUint32LE(view, 42, rec.localHeaderOffset);
        cdHeader.set(rec.nameBytes, 46);
        await handle.writeBytes(cdHeader);
        centralDirSize += cdHeader.byteLength;
      }

      const eocd = new Uint8Array(22);
      const eocdView = new DataView(eocd.buffer);
      writeUint32LE(eocdView, 0, 0x06054b50); // EOCD signature
      writeUint16LE(eocdView, 4, 0);
      writeUint16LE(eocdView, 6, 0);
      writeUint16LE(eocdView, 8, centralRecords.length);
      writeUint16LE(eocdView, 10, centralRecords.length);
      writeUint32LE(eocdView, 12, centralDirSize);
      writeUint32LE(eocdView, 16, centralDirStart);
      writeUint16LE(eocdView, 20, 0);
      await handle.writeBytes(eocd);
      return currentOffset + centralDirSize + eocd.byteLength;
    } finally {
      handle.close();
    }
  }

  private async parseZipEntries(handle: FileHandle): Promise<
    {
      entryPath: string;
      dataOffset: number;
      size: number;
      crc: number;
    }[]
  > {
    const total = handle.size ?? 0;
    if (total < 22) {
      throw new PersistenceError('VALIDATION_ERROR', 'Corrupt archive: file too small');
    }

    let offset = 0;
    const entries: {
      entryPath: string;
      dataOffset: number;
      size: number;
      crc: number;
    }[] = [];

    while (offset + 30 <= total) {
      handle.offset = offset;
      const header = await handle.readBytes(30);
      const sig = readUint32LE(header, 0);
      if (sig !== 0x04034b50) {
        break;
      }

      const compressionMethod = readUint16LE(header, 8);
      if (compressionMethod !== 0) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Unsupported ZIP compression method: ${compressionMethod}`,
        );
      }

      const expectedCrc = readUint32LE(header, 14);
      const compressedSize = readUint32LE(header, 18);
      const uncompressedSize = readUint32LE(header, 22);
      if (compressedSize !== uncompressedSize) {
        throw new PersistenceError('VALIDATION_ERROR', 'Corrupt archive: size mismatch');
      }

      const nameLength = readUint16LE(header, 26);
      const extraLength = readUint16LE(header, 28);
      const nameStart = offset + 30;
      const dataOffset = nameStart + nameLength + extraLength;

      if (dataOffset + uncompressedSize > total) {
        throw new PersistenceError('VALIDATION_ERROR', 'Corrupt archive: truncated entry');
      }

      const entryPath = decodeUtf8(await handle.readBytes(nameLength));
      if (!isValidArchiveEntryPath(entryPath)) {
        throw new PersistenceError(
          'VALIDATION_ERROR',
          `Rejected unsafe or unexpected archive entry: ${entryPath}`,
        );
      }

      entries.push({
        entryPath,
        dataOffset,
        size: uncompressedSize,
        crc: expectedCrc,
      });

      offset = dataOffset + uncompressedSize;
    }

    if (entries.length === 0) {
      throw new PersistenceError('VALIDATION_ERROR', 'Corrupt archive: no valid entries found');
    }

    return entries;
  }

  async inspectArchive(archivePath: string): Promise<{
    manifest: BackupManifest;
    entryCount: number;
    archiveByteSize: number;
  }> {
    const file = new File(archivePath);
    if (!file.exists) {
      throw new PersistenceError('NOT_FOUND', `Backup archive not found: ${archivePath}`);
    }
    const handle = file.open();
    let entries;
    let manifestBytes: Uint8Array;
    let manifestCrc: number;
    let archiveByteSize: number;
    try {
      entries = await this.parseZipEntries(handle);
      const manifestEntry = entries.find((e) => e.entryPath === 'manifest.json');
      if (!manifestEntry) {
        throw new PersistenceError('VALIDATION_ERROR', 'Backup archive is missing manifest.json');
      }
      handle.offset = manifestEntry.dataOffset;
      manifestBytes = await handle.readBytes(manifestEntry.size);
      manifestCrc = manifestEntry.crc;
      archiveByteSize = handle.size ?? 0;
    } finally {
      handle.close();
    }
    if (crc32(manifestBytes) !== manifestCrc) {
      throw new PersistenceError('VALIDATION_ERROR', 'Manifest CRC32 check failed');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(decodeUtf8(manifestBytes));
    } catch {
      throw new PersistenceError('VALIDATION_ERROR', 'Malformed manifest.json');
    }

    if (!validateBackupManifestStructure(parsed)) {
      throw new PersistenceError('VALIDATION_ERROR', 'Invalid manifest.json structure');
    }

    return {
      manifest: parsed,
      entryCount: entries.length,
      archiveByteSize,
    };
  }

  async extractAll(
    archivePath: string,
    stagingDir: string,
    options?: {
      onProgress?: (progress: ArchiveProgress) => void;
      signal?: AbortSignal;
    },
  ): Promise<void> {
    const normalizedStaging = stagingDir.endsWith('/') ? stagingDir.slice(0, -1) : stagingDir;
    const handle = new File(archivePath).open();
    try {
      const entries = await this.parseZipEntries(handle);

      for (let i = 0; i < entries.length; i++) {
        assertNotAborted(options?.signal);
        const entry = entries[i];
        if (!entry) continue;
        if (!isValidArchiveEntryPath(entry.entryPath)) {
          throw new PersistenceError(
            'VALIDATION_ERROR',
            `Rejected unsafe archive entry: ${entry.entryPath}`,
          );
        }

        handle.offset = entry.dataOffset;
        const data = await handle.readBytes(entry.size);
        if (crc32(data) !== entry.crc) {
          throw new PersistenceError(
            'VALIDATION_ERROR',
            `CRC32 check failed for archive entry: ${entry.entryPath}`,
          );
        }

        const destPath = `${normalizedStaging}/${entry.entryPath}`;
        const parentDirPath = destPath.slice(0, destPath.lastIndexOf('/'));
        const parentDir = new Directory(parentDirPath);
        if (!parentDir.exists) {
          parentDir.create({ intermediates: true });
        }

        const outFile = new File(destPath);
        await outFile.write(data);

        options?.onProgress?.({
          completedEntries: i + 1,
          totalEntries: entries.length,
          currentEntry: entry.entryPath,
        });
      }
    } finally {
      handle.close();
    }
  }
}
