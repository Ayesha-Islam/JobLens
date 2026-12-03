export function safeHttpUrl(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;

  try {
    const url = new URL(input);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}
