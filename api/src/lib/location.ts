export const US_STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);

export const NON_US_TERMS = [
  'united kingdom', 'uk', 'england', 'london', 'scotland', 'wales',
  'ireland', 'dublin', 'cork',
  'canada', 'toronto', 'vancouver', 'montreal', 'ontario', 'alberta',
  'british columbia', 'quebec', 'calgary', 'ottawa',
  'australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide',
  'new zealand', 'auckland',
  'india', 'bangalore', 'bengaluru', 'hyderabad', 'mumbai', 'delhi', 'pune', 'chennai',
  'germany', 'france', 'netherlands', 'spain', 'italy', 'poland',
  'ukraine', 'romania', 'sweden', 'norway', 'denmark', 'finland',
  'switzerland', 'austria', 'belgium', 'portugal', 'czech republic',
  'hungary', 'greece', 'croatia', 'serbia', 'bulgaria', 'slovakia',
  'slovenia', 'estonia', 'latvia', 'lithuania', 'luxembourg',
  'berlin', 'munich', 'frankfurt', 'hamburg', 'paris', 'lyon', 'marseille',
  'amsterdam', 'rotterdam', 'madrid', 'barcelona', 'rome', 'milan',
  'warsaw', 'krakow', 'kyiv', 'kharkiv', 'bucharest', 'stockholm',
  'oslo', 'copenhagen', 'helsinki', 'zurich', 'geneva', 'vienna',
  'brussels', 'lisbon', 'prague', 'budapest',
  'brazil', 'são paulo', 'sao paulo', 'rio de janeiro',
  'mexico city', 'ciudad de mexico', 'guadalajara', 'monterrey',
  'argentina', 'buenos aires', 'colombia', 'bogota', 'chile', 'santiago',
  'peru', 'lima', 'venezuela', 'caracas',
  'singapore', 'hong kong', 'japan', 'tokyo', 'osaka',
  'china', 'beijing', 'shanghai', 'shenzhen',
  'south korea', 'seoul', 'taiwan', 'taipei',
  'indonesia', 'jakarta', 'malaysia', 'kuala lumpur', 'thailand', 'bangkok',
  'vietnam', 'philippines', 'manila', 'pakistan', 'karachi', 'lahore',
  'bangladesh', 'dhaka', 'sri lanka',
  'israel', 'tel aviv', 'dubai', 'uae', 'abu dhabi', 'saudi arabia',
  'riyadh', 'qatar', 'doha', 'turkey', 'istanbul', 'ankara',
  'south africa', 'johannesburg', 'cape town', 'nigeria', 'lagos',
  'kenya', 'nairobi', 'egypt', 'cairo', 'ghana', 'accra', 'ethiopia',
  'europe', 'africa', 'asia', 'oceania', 'latin america', 'latam', 'south america',
  'northern america',
  'emea', 'apac', 'non-us', 'non us',
  'eu only', 'europe only', 'emea only', 'outside us', 'non-us only',
];

export const US_SIGNAL_PATTERNS: RegExp[] = [
  /\bunited\s+states\b/i,
  /\busa\b/i,
  /\bu\.s\./i,
  /\bus\s*[-/|,)]?\s*remote\b/i,
  /\bremote\s*[-/|,(]?\s*(us|u\.s\.|usa|united\s+states)\b/i,
  /\bremote\s*[—–-]\s*u\.?s\.?\s*based\b/i,
  /\bu\.?s\.?\s*based\b/i,
  /\b(us|usa|united\s+states)\s*only\b/i,
  /\bauthorized\s+to\s+work\s+in\s+the\s+(us|u\.s\.|united\s+states)\b/i,
  /\bmust\s+be\s+(located|based)\s+in\s+the\s+(us|u\.s\.|united\s+states)\b/i,
  /\bnorth\s+america\b/i,
  /\bnew\s+york|san\s+francisco|los\s+angeles|chicago|seattle|boston|austin|denver|atlanta|miami|dallas|houston|new\s+jersey|washington\s+d\.?c\.?\b/i,
];

function hasExplicitUs(text: string): boolean {
  return (
    /\bunited\s+states\b/i.test(text) ||
    /\bUSA\b/.test(text) ||
    /\bUS\b/.test(text) ||
    /\bU\.S\.(?:\b|$)/.test(text)
  );
}

export const NON_US_RESTRICTED_PATTERNS: RegExp[] = [
  /\[(india|canada|uk|united kingdom|europe|latam|latin america|emea|apac|australia|philippines|pakistan)\]/i,
  /\b(india|canada|uk|united kingdom|europe|latam|latin america|emea|apac|australia|philippines|pakistan)\s+only\b/i,
  /\b(remote|based|located)\s+(in|from)\s+(india|canada|uk|united kingdom|europe|latam|latin america|emea|apac|australia|philippines|pakistan)\b/i,
  /\bapplicants?\s+.*\bmust\s+be\s+from\s+(latin america|latam|canada|india|europe|emea|apac)\b/i,
  /\boutside\s+(the\s+)?(us|u\.s\.|united states)\b/i,
  /\b(non[-\s]?us|non[-\s]?u\.s\.)\s+only\b/i,
  /\b(cdmx|belo horizonte|florian[óo]polis|porto alegre|s[ãa]o paulo|campinas)\b/i,
];

const NON_US_LOCATION_PATTERNS: RegExp[] = [
  /\b(?:location|located|based|office|position|role)\s*[:\-]?\s*(?:canada|portugal|india|brazil|mexico|argentina|colombia|chile|peru|singapore|japan|china|taiwan|indonesia|malaysia|thailand|vietnam|philippines|pakistan|bangladesh|israel|dubai|uae|saudi|qatar|turkey|south africa|nigeria|kenya|egypt|australia|new zealand|europe|emea|apac)\b/i,
  /\b(?:canada|portugal|india|brazil|mexico|argentina|colombia|chile|peru|singapore|japan|china|taiwan|indonesia|malaysia|thailand|vietnam|philippines|pakistan|bangladesh|israel|dubai|uae|saudi|qatar|turkey|south africa|nigeria|kenya|egypt|australia|new zealand|europe|emea|apac)\s*(?:remote|only|based)\b/i,
];

const GLOBAL_REMOTE_VALUES = new Set([
  '',
  'remote',
  'remote us',
  'us remote',
  'remote (us)',
  'remote - us',
  'remote - united states',
  'remote, usa',
  'remote usa',
  'remote worldwide',
  'fully remote',
  '100% remote',
  'remote-first',
  'remote first',
  'distributed',
  'anywhere',
  'anywhere in the world',
  'worldwide',
  'probably worldwide',
  'global',
  'work from anywhere',
  'united states',
  'usa',
  'us',
]);

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[🌏🌎🌍🇺🇸]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsTerm(text: string, term: string): boolean {
  if (!text || !term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

export function normalizeLocationKey(location: string | null | undefined): string {
  const raw = normalizeText(location ?? 'remote');

  if (GLOBAL_REMOTE_VALUES.has(raw)) return 'remote';

  return raw || 'remote';
}

export interface UsEligibility {
  eligible: boolean;
  reason?: 'non_us_restricted' | 'missing_us_signal';
}

export function classifyUsEligibility(input: {
  location: string | null | undefined;
  title?: string | null;
  description?: string | null;
}): UsEligibility {
  const location = normalizeText(input.location ?? '');
  const title = normalizeText(input.title ?? '');
  const description = normalizeText(input.description ?? '');
  const combined = `${title}\n${location}\n${description}`;

  if (NON_US_RESTRICTED_PATTERNS.some(pattern => pattern.test(combined))) {
    return { eligible: false, reason: 'non_us_restricted' };
  }

  const rawLocation = input.location ?? '';
  const locationHasNonUs = NON_US_TERMS.some(term => containsTerm(location, term));
  const stateMatches = rawLocation.match(/\b([A-Z]{2})\b/g);
  const stateIsUs = Boolean(stateMatches && stateMatches.some(state => US_STATES.has(state)));
  const locationHasUs =
    hasExplicitUs(rawLocation) ||
    US_SIGNAL_PATTERNS.some(pattern => pattern.test(location)) ||
    (stateIsUs && !locationHasNonUs);

  const descriptionHasNonUsLocation = NON_US_LOCATION_PATTERNS.some(pattern => pattern.test(description));
  const genericRemote = GLOBAL_REMOTE_VALUES.has(location);

  if (locationHasUs) {
    if (genericRemote && descriptionHasNonUsLocation) {
      return { eligible: false, reason: 'non_us_restricted' };
    }
    return { eligible: true };
  }

  if (locationHasNonUs) {
    return { eligible: false, reason: 'non_us_restricted' };
  }

  if (genericRemote) {
    if (descriptionHasNonUsLocation) {
      return { eligible: false, reason: 'non_us_restricted' };
    }
    if (
      hasExplicitUs(input.title ?? '') ||
      hasExplicitUs(input.description ?? '') ||
      US_SIGNAL_PATTERNS.some(pattern => pattern.test(`${title}\n${description}`))
    ) {
      return { eligible: true };
    }
    return { eligible: false, reason: 'missing_us_signal' };
  }

  if (hasExplicitUs(input.title ?? '') || hasExplicitUs(input.description ?? '') || US_SIGNAL_PATTERNS.some(pattern => pattern.test(`${title}\n${description}`))) {
    return { eligible: true };
  }

  return { eligible: false, reason: 'missing_us_signal' };
}
