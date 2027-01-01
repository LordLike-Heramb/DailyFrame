import { chacha20poly1305 } from '@noble/ciphers/chacha';
import { scryptAsync } from '@noble/hashes/scrypt';

// Layout: magic(4) salt(16) noncePrefix(7), then sealed chunks.
const MAGIC = [0x44, 0x46, 0x45, 0x31]; // "DFE1"
const HEADER = 27;
const CHUNK = 256 * 1024;
const TAG = 16;

export interface Source {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
}
export type Sink = (bytes: Uint8Array) => Promise<void>;

const deriveKey = (password: string, salt: Uint8Array) =>
  scryptAsync(password.normalize('NFKC'), salt, { N: 2 ** 15, r: 8, p: 1, dkLen: 32 });

// Counter plus a final-chunk flag: reordered or cut-off files fail to decrypt.
function nonce(prefix: Uint8Array, index: number, last: boolean): Uint8Array {
  const out = new Uint8Array(12);
  out.set(prefix);
  new DataView(out.buffer).setUint32(7, index);
  out[11] = last ? 1 : 0;
  return out;
}

/** `random` must be 23 fresh, cryptographically secure bytes. */
export async function encrypt(
  source: Source,
  sink: Sink,
  password: string,
  random: Uint8Array,
): Promise<void> {
  const salt = random.slice(0, 16);
  const prefix = random.slice(16, 23);
  const key = await deriveKey(password, salt);
  await sink(new Uint8Array([...MAGIC, ...salt, ...prefix]));
  const chunks = Math.max(1, Math.ceil(source.size / CHUNK));
  for (let i = 0; i < chunks; i++) {
    const plain = await source.read(i * CHUNK, Math.min(CHUNK, source.size - i * CHUNK));
    await sink(chacha20poly1305(key, nonce(prefix, i, i === chunks - 1)).encrypt(plain));
    // Let the screen stay responsive between chunks.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

export async function decrypt(source: Source, sink: Sink, password: string): Promise<void> {
  const header = await source.read(0, HEADER);
  if (source.size < HEADER + TAG || MAGIC.some((byte, i) => header[i] !== byte)) {
    throw new Error('This is not an encrypted DailyFrame backup.');
  }
  const key = await deriveKey(password, header.slice(4, 20));
  const prefix = header.slice(20, HEADER);
  const chunks = Math.ceil((source.size - HEADER) / (CHUNK + TAG));
  for (let i = 0; i < chunks; i++) {
    const offset = HEADER + i * (CHUNK + TAG);
    const sealed = await source.read(offset, Math.min(CHUNK + TAG, source.size - offset));
    let plain: Uint8Array;
    try {
      plain = chacha20poly1305(key, nonce(prefix, i, i === chunks - 1)).decrypt(sealed);
    } catch {
      throw new Error('Wrong password, or the backup file is damaged.');
    }
    await sink(plain);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
