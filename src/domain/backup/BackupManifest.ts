export const BACKUP_FORMAT_VERSION = 1;
export const MIN_SUPPORTED_BACKUP_FORMAT_VERSION = 1;
export const MAX_SUPPORTED_BACKUP_FORMAT_VERSION = 1;
export const MAX_SUPPORTED_SCHEMA_VERSION = 5;

export interface BackupDatabaseManifest {
  readonly path: 'database/snapshot.json';
  readonly sha256: string;
  readonly byteSize: number;
}

export interface BackupCounts {
  readonly collections: number;
  readonly photos: number;
  readonly mediaAssets: number;
  readonly editProjects: number;
  readonly collageProjects: number;
  readonly videoProjects: number;
  readonly videoProjectItems: number;
}

export interface BackupMediaEntry {
  readonly relativePath: string;
  readonly byteSize: number;
  readonly sha256: string;
  readonly mediaAssetId?: string;
}

export interface BackupManifest {
  readonly formatVersion: number;
  readonly appVersion: string;
  readonly createdAt: string;
  readonly schemaVersion: number;
  readonly database: BackupDatabaseManifest;
  readonly counts: BackupCounts;
  readonly media: readonly BackupMediaEntry[];
}

export interface BackupCompatibilityResult {
  readonly compatible: boolean;
  readonly warnings: readonly string[];
  readonly errors: readonly string[];
}

export function isValidRelativeMediaPath(relativePath: string): boolean {
  if (!relativePath || relativePath.startsWith('/') || relativePath.startsWith('\\')) {
    return false;
  }
  if (/^[a-zA-Z]:/.test(relativePath)) {
    return false;
  }
  if (relativePath.includes('\0')) {
    return false;
  }
  const segments = relativePath.split(/[\\/]/);
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    return false;
  }
  return relativePath.startsWith('media/');
}

export function isValidArchiveEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.startsWith('/') || entryPath.startsWith('\\')) {
    return false;
  }
  if (/^[a-zA-Z]:/.test(entryPath) || entryPath.includes('\0')) {
    return false;
  }
  const segments = entryPath.split(/[\\/]/);
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
    return false;
  }
  return (
    entryPath === 'manifest.json' ||
    entryPath === 'database/snapshot.json' ||
    entryPath.startsWith('media/')
  );
}

export function checkBackupCompatibility(
  manifest: BackupManifest,
  currentAppVersion: string,
  currentSchemaVersion: number = MAX_SUPPORTED_SCHEMA_VERSION,
): BackupCompatibilityResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (
    typeof manifest.formatVersion !== 'number' ||
    !Number.isInteger(manifest.formatVersion) ||
    manifest.formatVersion < MIN_SUPPORTED_BACKUP_FORMAT_VERSION ||
    manifest.formatVersion > MAX_SUPPORTED_BACKUP_FORMAT_VERSION
  ) {
    errors.push(
      `Unsupported backup format version: ${String(manifest.formatVersion)}. Supported: ${MIN_SUPPORTED_BACKUP_FORMAT_VERSION}-${MAX_SUPPORTED_BACKUP_FORMAT_VERSION}.`,
    );
  }

  if (
    typeof manifest.schemaVersion !== 'number' ||
    !Number.isInteger(manifest.schemaVersion) ||
    manifest.schemaVersion < 1 ||
    manifest.schemaVersion > currentSchemaVersion
  ) {
    errors.push(
      `Incompatible database schema version: ${String(manifest.schemaVersion)}. Current app supports up to v${currentSchemaVersion}.`,
    );
  } else if (manifest.schemaVersion < currentSchemaVersion) {
    warnings.push(
      `Backup uses older schema v${manifest.schemaVersion}; migrations will run after restore to reach v${currentSchemaVersion}.`,
    );
  }

  if (manifest.appVersion !== currentAppVersion) {
    warnings.push(
      `Backup was created by DailyFrame v${manifest.appVersion} (current: v${currentAppVersion}).`,
    );
  }

  return {
    compatible: errors.length === 0,
    warnings,
    errors,
  };
}

export function validateBackupManifestStructure(raw: unknown): raw is BackupManifest {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const m = raw as Record<string, unknown>;
  if (
    typeof m.formatVersion !== 'number' ||
    typeof m.appVersion !== 'string' ||
    typeof m.createdAt !== 'string' ||
    typeof m.schemaVersion !== 'number'
  ) {
    return false;
  }
  if (!m.database || typeof m.database !== 'object') {
    return false;
  }
  const db = m.database as Record<string, unknown>;
  if (
    db.path !== 'database/snapshot.json' ||
    typeof db.sha256 !== 'string' ||
    typeof db.byteSize !== 'number'
  ) {
    return false;
  }
  if (!m.counts || typeof m.counts !== 'object') {
    return false;
  }
  if (!Array.isArray(m.media)) {
    return false;
  }
  for (const entry of m.media) {
    if (!entry || typeof entry !== 'object') {
      return false;
    }
    const e = entry as Record<string, unknown>;
    if (
      typeof e.relativePath !== 'string' ||
      !isValidRelativeMediaPath(e.relativePath) ||
      typeof e.byteSize !== 'number' ||
      e.byteSize < 0 ||
      typeof e.sha256 !== 'string'
    ) {
      return false;
    }
  }
  return true;
}
