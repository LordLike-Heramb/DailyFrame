import { ZipStoreArchiveAdapter } from '../BackupArchiveAdapter';

const mockFiles = new Map<string, Uint8Array>();

// Writes finish late, as on a device, so a missing `await` fails this test.
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async bytes() {
      return mockFiles.get(this.uri)!;
    }
    create() {
      mockFiles.set(this.uri, new Uint8Array(0));
    }
    open() {
      const uri = this.uri;
      return {
        offset: 0,
        get size() {
          return mockFiles.get(uri)!.length;
        },
        async readBytes(length: number) {
          const start = this.offset;
          this.offset += length;
          return mockFiles.get(uri)!.slice(start, this.offset);
        },
        async writeBytes(data: Uint8Array) {
          await new Promise((resolve) => setTimeout(resolve, 5));
          mockFiles.set(uri, new Uint8Array([...mockFiles.get(uri)!, ...data]));
        },
        close() {},
      };
    }
    async write(data: Uint8Array) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      mockFiles.set(this.uri, new Uint8Array(data));
    }
  },
  Directory: class {
    exists = true;
  },
}));

it('writes an archive and extracts the same bytes', async () => {
  const adapter = new ZipStoreArchiveAdapter();
  const bytes = new Uint8Array([1, 2, 3, 4]);

  await adapter.createArchive([{ entryPath: 'database/snapshot.json', bytes }], 'a.zip');
  await adapter.extractAll('a.zip', 'stage');

  expect(mockFiles.get('stage/database/snapshot.json')).toEqual(bytes);
});
