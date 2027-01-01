import { decrypt, encrypt, type Source } from '../encryption';

const source = (data: Uint8Array): Source => ({
  size: data.length,
  read: async (offset, length) => data.slice(offset, offset + length),
});

async function collect(run: (sink: (b: Uint8Array) => Promise<void>) => Promise<void>) {
  const parts: Uint8Array[] = [];
  await run(async (bytes) => {
    parts.push(bytes.slice());
  });
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

it('round-trips several chunks and rejects bad input', async () => {
  const plain = new Uint8Array(600_000).map((_, i) => i % 251);
  const random = new Uint8Array(23).fill(7);
  const sealed = await collect((sink) => encrypt(source(plain), sink, 'correct horse', random));
  const open = (data: Uint8Array, password: string) =>
    collect((sink) => decrypt(source(data), sink, password));

  expect(await open(sealed, 'correct horse')).toEqual(plain);
  await expect(open(sealed, 'wrong password')).rejects.toThrow('Wrong password');
  // Dropping the final chunk must not pass as a shorter, valid backup.
  await expect(open(sealed.slice(0, 27 + 2 * (262_144 + 16)), 'correct horse')).rejects.toThrow();
}, 30_000);
