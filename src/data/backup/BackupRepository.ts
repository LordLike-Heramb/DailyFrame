import { File, Paths } from 'expo-file-system';

export interface BackupMetadata {
  readonly lastBackupAt: string | null;
  readonly lastBackupFormatVersion: number | null;
  readonly lastBackupAppVersion: string | null;
}

const DEFAULT_METADATA: BackupMetadata = {
  lastBackupAt: null,
  lastBackupFormatVersion: null,
  lastBackupAppVersion: null,
};

export class BackupRepository {
  private readonly metaFilePath: string;

  constructor(baseDir: string = Paths.document.uri) {
    const normalizedBase = baseDir.endsWith('/') ? baseDir.slice(0, -1) : baseDir;
    this.metaFilePath = `${normalizedBase}/backup-meta.json`;
  }

  async getMetadata(): Promise<BackupMetadata> {
    try {
      const file = new File(this.metaFilePath);
      if (!file.exists) {
        return DEFAULT_METADATA;
      }
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<BackupMetadata>;
      return {
        lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : null,
        lastBackupFormatVersion:
          typeof parsed.lastBackupFormatVersion === 'number'
            ? parsed.lastBackupFormatVersion
            : null,
        lastBackupAppVersion:
          typeof parsed.lastBackupAppVersion === 'string' ? parsed.lastBackupAppVersion : null,
      };
    } catch {
      return DEFAULT_METADATA;
    }
  }

  async saveMetadata(metadata: BackupMetadata): Promise<void> {
    const file = new File(this.metaFilePath);
    await file.write(JSON.stringify(metadata));
  }
}
