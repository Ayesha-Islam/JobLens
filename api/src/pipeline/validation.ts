import type { Job } from '../domain/job';
import type { SkipReason } from '../domain/scrape';
import { cleanDescription } from './description';
import { classifyUsEligibility } from '../lib/location';

const LINKEDIN_SOURCE = 'LinkedIn';
export const LINKEDIN_MIN_PRESERVE_CHARS = 220;
export const LINKEDIN_MIN_REPLACEMENT_CHARS = 300;
export const LINKEDIN_MIN_REPLACEMENT_GAIN = 120;

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: SkipReason; detail?: string };

const NAV_START_RE = /^(log in|frontpage|dark mode|general\s+frontpage|join\s+remote\s+ok|join\s+log\s+in|sign up\s+to|create account|forgot password|please\s+(enable|accept)|cookie\s+(policy|notice)|hire remote workers\s+post|learn the skills employers|enhance your skills with courses|sort by latest jobs)/i;

const TITLE_JOB_KEYWORDS_RE = /\b(engineer|developer|designer|manager|analyst|specialist|administrator|assistant|representative|support|product|data|devops|sre|architect|lead|director|intern|consultant|advocate|scientist|editor|writer|recruiter|coordinator|operator)\b/i;
const DESCRIPTION_JOB_KEYWORDS_RE = /role|responsibilit|requirement|qualif|experience|skill|candidate|position|engineer|developer|designer|manager|team|project|work|what you|what we|about the role|must have|you will|we are looking|we're looking|join our|join us|salary|compensation|benefit|remote/i;

export function textLooksLikeJobDescription(text: string, title: string): boolean {
  const cleaned = text.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!cleaned) return false;

  const hasDescriptionSignal = DESCRIPTION_JOB_KEYWORDS_RE.test(cleaned);
  const hasTitleSignal = TITLE_JOB_KEYWORDS_RE.test(title);

  if (isLinkedInAuthWall(text)) return false;

  return hasDescriptionSignal && (hasTitleSignal || cleaned.length >= 300);
}

export function isLinkedInAuthWall(description: string): boolean {
  const text = description.toLowerCase().replace(/\s+/g, ' ').trim();

  const authWallSignals = [
    'join or sign in to find your next job',
    'email or phone',
    'forgot password',
    'sign in with email',
    'new to linkedin',
    'join now',
    'by clicking continue to join or sign in',
    'linkedin user agreement',
    'linkedin privacy policy',
    'linkedin cookie policy',
  ];

  return authWallSignals.some(signal => text.includes(signal));
}

export function isJammedNavigationShell(text: string): boolean {
  const compact = text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return (
    compact.includes('closehomehomegeneral') ||
    compact.includes('homegeneraljobs') ||
    (compact.includes('generaljobs') && compact.includes('similarjobs'))
  );
}

export function isRemoteHubPageWrapper(description: string): boolean {
  const text = description.toLowerCase().replace(/\s+/g, ' ').trim();

  if (isJammedNavigationShell(description)) return true;

  const hasPageChrome =
    /\b(home|general|jobs|companies|post a job|sign in|log in|menu|close)\b/i.test(text);
  const hasSimilarJobs = /\bsimilar jobs\b|\brelated jobs\b|\brecommended jobs\b/i.test(text);
  const hasFooterOrSidebar =
    /\bremotehub\b|\bcompany profile\b|\bshare this job\b|\bapply now\b|\bposted\b|\bviews\b/i.test(text);

  return hasSimilarJobs && hasPageChrome && hasFooterOrSidebar;
}

export function isBadScrapedDescription(description: string, company: string): boolean {
  const text = description.toLowerCase().replace(/\s+/g, ' ').trim();
  const companyKey = company.toLowerCase().trim();
  if (!text) return true;
  if (isLinkedInAuthWall(description)) return true;
  if (isRemoteHubPageWrapper(description)) return true;

  if (text.includes('sort by latest jobs highest paid')) return true;
  if (text.includes('apply for this job please let')) return true;
  if (text.includes('please let') && text.includes('found this position on')) return true;
  if (text.includes('about fluidstack') && companyKey !== 'fluidstack') return true;
  if (text.includes('remote jobs for digital working nomads') && !text.includes(companyKey)) return true;
  if (text.includes('find the best remote jobs') && !text.includes(companyKey)) return true;
  if (
    text.includes('similar jobs') &&
    text.includes('home') &&
    text.includes('general') &&
    text.includes('close')
  ) {
    return true;
  }

  if (
    text.includes('remotehub') &&
    text.includes('similar jobs')
  ) {
    return true;
  }

  if (/error\s+10\d{2}/i.test(description)) return true;
  if (/ray\s+id|cloudflare|you are being rate limited|access denied|attention required/i.test(description)) return true;
  if (/enable javascript and cookies to continue/i.test(description)) return true;
  if (/remote jobs for digital working nomads|find the best remote jobs/i.test(text) && !text.includes(companyKey)) return true;

  return false;
}

export function validateDescription(description: string, company: string, title = ''): ValidationResult {
  const cleaned = cleanDescription(description);
  if (!cleaned) return { ok: false, reason: 'description_empty' };
  if (cleaned.length < 80) return { ok: false, reason: 'description_too_short', detail: `${cleaned.length} chars` };
  if (NAV_START_RE.test(cleaned)) return { ok: false, reason: 'description_nav_text' };
  if (isBadScrapedDescription(cleaned, company)) return { ok: false, reason: 'description_bad_scrape' };

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 15) return { ok: false, reason: 'description_too_short', detail: `${words.length} words` };
  if (!textLooksLikeJobDescription(cleaned, title)) return { ok: false, reason: 'description_missing_job_keywords' };

  return { ok: true };
}

export function isLinkedInSource(source: string): boolean {
  return source.trim().toLowerCase() === LINKEDIN_SOURCE.toLowerCase();
}

export function hasUsableDescription(job: Job, description: string, minChars = 80): boolean {
  const cleaned = cleanDescription(description);
  return cleaned.length >= minChars && validateDescription(cleaned, job.company, job.title).ok;
}

export function normalizeDetailJobType(raw?: string): Job['jobType'] | undefined {
  if (!raw) return undefined;

  const value = raw.toLowerCase().replace(/[_\s-]+/g, ' ').trim();
  if (!value) return undefined;

  if (/\bfull time\b/.test(value)) return 'FULL_TIME';
  if (/\bpart time\b/.test(value)) return 'PART_TIME';
  if (/\bintern(ship)?\b/.test(value)) return 'INTERNSHIP';
  if (/\bfreelance\b/.test(value)) return 'FREELANCE';
  if (/\bcontract(or)?\b/.test(value)) return 'CONTRACT';
  if (/\btemporary\b/.test(value)) return 'CONTRACT';

  return undefined;
}

export function shouldAcceptEnrichedDescription(job: Job, currentDescription: string, enrichedDescription: string): boolean {
  const current = cleanDescription(currentDescription);
  const enriched = cleanDescription(enrichedDescription);

  if (isLinkedInSource(job.source) && isLinkedInAuthWall(enriched)) {
    return false;
  }

  if (!hasUsableDescription(job, enriched, LINKEDIN_MIN_REPLACEMENT_CHARS)) {
    return false;
  }

  if (!isLinkedInSource(job.source)) {
    return enriched.length > current.length;
  }

  const currentIsUsable = hasUsableDescription(job, current, LINKEDIN_MIN_PRESERVE_CHARS);

  if (!currentIsUsable) {
    return enriched.length >= Math.max(current.length, LINKEDIN_MIN_REPLACEMENT_CHARS);
  }

  return enriched.length >= current.length + LINKEDIN_MIN_REPLACEMENT_GAIN;
}

export function validateUSRemote(job: Job): ValidationResult {
  const result = classifyUsEligibility({
    location: job.location,
    title: job.title,
    description: job.description,
  });

  return result.eligible
    ? { ok: true }
    : { ok: false, reason: result.reason ?? 'missing_us_signal' };
}
