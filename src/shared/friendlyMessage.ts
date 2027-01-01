/** Drops stack traces and internal IDs from messages shown to people. */
export function friendlyMessage(message: string): string {
  const firstLine = message.split('\n')[0] ?? '';
  return firstLine.replace(/( for asset)? [0-9a-f]{8}-[0-9a-f-]{27}/gi, '').trim();
}
