const COMPLETE_TAG_RE = /<\/?[a-zA-Z!][^>]*>/g;
const RESIDUAL_TAG_RE = /<\/?[a-zA-Z!][^>]*/g;

function decodeEntitiesOnce(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#x0*27;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}


export function decodeHtmlEntities(text: string): string {
  if (!text) return '';

  let decoded = text;
  for (let pass = 0; pass < 2; pass++) {
    decoded = decodeEntitiesOnce(decoded);
  }

  return decoded;
}

export function cleanHtml(raw: string): string {
  if (!raw) return '';

  return decodeHtmlEntities(raw)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')

    
    .replace(/<h[1-6][^>]*>/gi, '\n## ')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(
      /<(p|div)[^>]*>\s*<(strong|b)[^>]*>\s*([\s\S]{2,120}?)\s*<\/\2>\s*<\/\1>/gi,
      (_match, _block, _bold, text) => `\n## ${text}\n\n`
    )
    .replace(
      /<(strong|b)[^>]*>\s*([^<]{2,120}?)\s*(?:<br\s*\/?>\s*){1,}<\/\1>/gi,
      (_match, _tag, text) => `\n## ${text}\n\n`
    )

    .replace(/<(p|div|li|h[1-6])[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<(p|div|section|article|ul|ol|li)[^>]*>/gi, '\n')
    .replace(/<\/(p|div|section|article|ul|ol|li)>/gi, '\n')
    .replace(/<\/?(a|span|button|mat-icon|mat-chip|small|label|em|i)[^>]*>/gi, ' ')
    .replace(COMPLETE_TAG_RE, ' ')
    
    .replace(RESIDUAL_TAG_RE, ' ')
    .replace(/[\u00A0\u200B\u200C\u200D\u2028\u2029\uFEFF]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^(## .+)\n(?!\n)/gm, '$1\n\n')
    .trim();
}

export function toDisplayText(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const cleaned = finalizeDescription(cleanHtml(raw))
    .replace(/^#{1,6}\s+/gm, '')
    .trim();

  return cleaned || null;
}

function normalizeDescriptionWhitespace(text: string): string {
  return text
    .replace(/[\u00A0\u200B\u200C\u200D\u2028\u2029\uFEFF]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const MAX_DESCRIPTION_CHARS = 12_000;

const TRAILING_NOISE_PATTERNS: RegExp[] = [
  /(?:\n+\s*)?apply for this position\s*$/i,
  /(?:\n+\s*)?apply now\s*$/i,
  /(?:\n+\s*)?apply here\s*$/i,
  /(?:\n+\s*)?submit your application\s*$/i,
  /(?:\n+\s*)?please see (?:here for )?our privacy (?:statement|policy)\s*$/i,
  /(?:\n+\s*)?privacy (?:statement|policy)\s*$/i,
  /(?:\n+\s*)?we are an equal opportunity[^\n]*$/i,
  /(?:\n+\s*)?equal opportunity employer[^\n]*$/i,
];

export function finalizeDescription(text: string): string {
  if (!text) return '';

  let cleaned = normalizeDescriptionWhitespace(text);

  for (let pass = 0; pass < 3; pass++) {
    const before = cleaned;
    for (const pattern of TRAILING_NOISE_PATTERNS) {
      cleaned = cleaned.replace(pattern, '').trim();
    }
    if (cleaned === before) break;
  }

  cleaned = normalizeDescriptionWhitespace(cleaned);

  if (cleaned.length > MAX_DESCRIPTION_CHARS) {
    const clipped = cleaned.slice(0, MAX_DESCRIPTION_CHARS);
    const boundary = Math.max(
      clipped.lastIndexOf('. '),
      clipped.lastIndexOf('.\n'),
      clipped.lastIndexOf('\n\n')
    );
    cleaned = (boundary > MAX_DESCRIPTION_CHARS * 0.8 ? clipped.slice(0, boundary + 1) : clipped).trim();
  }

  return cleaned;
}
