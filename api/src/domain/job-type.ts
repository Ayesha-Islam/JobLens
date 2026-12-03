import type { ScraperJobType } from './job';

export function normalizeJobType(raw?: string | null): ScraperJobType | undefined {
  if (!raw) return undefined;

  const value = raw.toLowerCase().replace(/[_\s-]+/g, ' ').trim();
  if (!value) return undefined;

  if (/\bfull time\b/.test(value)) return 'FULL_TIME';
  if (/\bpart time\b/.test(value)) return 'PART_TIME';
  if (/\bintern(ship)?\b/.test(value)) return 'INTERNSHIP';
  if (/\bfreelance\b/.test(value)) return 'FREELANCE';
  if (/\bcontract(or)?\b/.test(value)) return 'CONTRACT';

  return undefined;
}

export function inferJobType(text: string): ScraperJobType {
  const normalized = normalizeJobType(text);
  if (normalized) return normalized;

  const value = text.toLowerCase();
  if (/\bfull[\s-]?time\b/.test(value)) return 'FULL_TIME';
  if (/\bpart[\s-]?time\b/.test(value)) return 'PART_TIME';
  if (/\bfreelance\b/.test(value)) return 'FREELANCE';
  if (/\bcontract\b/.test(value)) return 'CONTRACT';
  if (/\bintern(ship)?\b/.test(value)) return 'INTERNSHIP';
  return 'UNKNOWN';
}

export function toPrismaJobType(
  type: ScraperJobType
): 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE' | 'UNKNOWN' {
  switch (type) {
    case 'FULL_TIME': return 'FULL_TIME';
    case 'PART_TIME': return 'PART_TIME';
    case 'CONTRACT': return 'CONTRACT';
    case 'INTERNSHIP': return 'INTERNSHIP';
    case 'FREELANCE': return 'FREELANCE';
    default: return 'UNKNOWN';
  }
}
