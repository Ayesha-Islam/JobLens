const PRIVATE_IPV4_RE =
  /^(0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})$/;

const PRIVATE_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  '0.0.0.0',
  '::',
  '::1',
]);

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/^\[|\]$/g, '');
}

export function isSafeJobUrl(input: string | null | undefined): boolean {
  if (!input || typeof input !== 'string') return false;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return false;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;

  return true;
}


export function isSafeOutboundUrl(input: string | null | undefined): boolean {
  if (!isSafeJobUrl(input)) return false;

  const url = new URL(input!);
  const hostname = normalizeHostname(url.hostname);

  if (PRIVATE_HOSTNAMES.has(hostname)) return false;
  if (PRIVATE_IPV4_RE.test(hostname)) return false;
  if (
    hostname.includes(':') &&
    (hostname.startsWith('fe80:') ||
      hostname.startsWith('fc') ||
      hostname.startsWith('fd'))
  ) {
    return false;
  }
  if (hostname.endsWith('.internal') || hostname.endsWith('.local')) return false;

  return true;
}
