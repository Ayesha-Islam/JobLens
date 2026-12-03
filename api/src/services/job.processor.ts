import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';
import chalk from 'chalk';
import type { Prisma } from '@prisma/client';
import type { Job, ScraperOptions } from '../domain/job';
import { toPrismaJobType } from '../domain/job-type';
import { cleanHtml } from '../lib/html';
import { cleanDescription, getDescriptionParagraphs, getDescriptionPreview } from '../pipeline/description';
import { isSafeJobUrl, isSafeOutboundUrl } from '../lib/url-safety';
import { classifyUsEligibility, normalizeLocationKey } from '../lib/location';
import { parseSalary } from '../lib/salary';
import { DetailExtractor, extractionMethodKey, getSourcePolicy } from '../pipeline/enrich';
import type { SkipReason } from '../domain/scrape';
import {
  type ValidationResult,
  LINKEDIN_MIN_PRESERVE_CHARS,
  LINKEDIN_MIN_REPLACEMENT_CHARS,
  LINKEDIN_MIN_REPLACEMENT_GAIN,
  hasUsableDescription,
  isBadScrapedDescription,
  isJammedNavigationShell,
  isLinkedInAuthWall,
  isLinkedInSource,
  isRemoteHubPageWrapper,
  normalizeDetailJobType,
  shouldAcceptEnrichedDescription,
  textLooksLikeJobDescription,
  validateDescription,
  validateUSRemote,
} from '../pipeline/validation';

const TRACE = process.env.TRACE === 'true';
const DEBUG = process.env.DEBUG === 'true' || TRACE;

export type { SkipReason } from '../domain/scrape';

export interface SourceQualityMetrics {
  badDescriptions: number;
  missingCompany: number;
  missingLocation: number;
  enrichmentFailures: number;
  warningRate: number;
  rejectionRate: number;
  duplicateRate: number;
}

export interface JobProcessResult {
  found: number;
  enriched: number;
  enrichmentFailed: number;
  avgDescriptionChars: number;
  added: number;
  duplicates: number;
  skipped: number;
  filtered: number;
  descriptionUpdated: number;
  skipReasons: Record<SkipReason, number>;
  extractionMethods: Record<string, number>;
  warnings: string[];
  dbErrors: number;
  quality: SourceQualityMetrics;
}

interface JobServiceLike {
  saveJobs(jobs: Prisma.JobCreateInput[]): Promise<{
    added: number;
    duplicates: number;
    skipped: number;
    descriptionUpdated?: number;
  }>;
}

function emptySkipReasons(): Record<SkipReason, number> {
  return {
    missing_required_field: 0,
    invalid_url: 0,
    description_empty: 0,
    description_too_short: 0,
    description_nav_text: 0,
    description_missing_job_keywords: 0,
    description_bad_scrape: 0,
    enrichment_failed: 0,
    non_us_restricted: 0,
    missing_us_signal: 0,
  };
}

function inc(stats: JobProcessResult, reason: SkipReason): void {
  stats.skipped++;
  stats.skipReasons[reason]++;
}

function calculateQuality(stats: JobProcessResult, missingCompany: number, missingLocation: number): SourceQualityMetrics {
  const badDescriptions =
    stats.skipReasons.description_empty +
    stats.skipReasons.description_too_short +
    stats.skipReasons.description_nav_text +
    stats.skipReasons.description_missing_job_keywords +
    stats.skipReasons.description_bad_scrape;

  const warnings = stats.warnings.length;
  const found = stats.found || 0;
  const rejectionCount = stats.skipped + stats.filtered + stats.duplicates;

  return {
    badDescriptions,
    missingCompany,
    missingLocation,
    enrichmentFailures: stats.enrichmentFailed,
    warningRate: found > 0 ? Number((warnings / found).toFixed(3)) : 0,
    rejectionRate: found > 0 ? Number((rejectionCount / found).toFixed(3)) : 0,
    duplicateRate: found > 0 ? Number((stats.duplicates / found).toFixed(3)) : 0,
  };
}

function toDbJob(job: Job): Prisma.JobCreateInput {
  let postedAt: Date | undefined;
  try {
    postedAt = job.postedAt ? new Date(job.postedAt) : undefined;
    if (postedAt && isNaN(postedAt.getTime())) postedAt = undefined;
  } catch {
    postedAt = undefined;
  }

  const company = job.company.trim();
  const position = job.title.trim();
  const location = job.location?.trim() || null;
  const parsedSalary = parseSalary(job.salary);

  return {
    position,
    company,
    location,
    salary: job.salary?.trim() || null,
    salaryMin: job.salaryMin ?? parsedSalary.min ?? null,
    salaryMax: job.salaryMax ?? parsedSalary.max ?? null,
    salaryCurrency: job.salaryCurrency ?? parsedSalary.currency,
    salaryPeriod: job.salaryPeriod ?? parsedSalary.period,
    type: toPrismaJobType(job.jobType),
    url: job.url.trim(),
    source: job.source.trim(),
    description: cleanDescription(job.description),
    companyKey: company.toLowerCase(),
    positionKey: position.toLowerCase(),
    locationKey: normalizeLocationKey(location),
    ...(postedAt ? { postedAt } : {}),
  };
}

export class JobProcessor {
  constructor(
    private jobService: JobServiceLike,
    private config: ScraperOptions = {}
  ) { }

  private validateBase(job: Job): ValidationResult {
    if (!job.title?.trim() || !job.company?.trim() || !job.url?.trim() || !job.source?.trim()) {
      return { ok: false, reason: 'missing_required_field' };
    }

    if (!isSafeJobUrl(job.url)) {
      return { ok: false, reason: 'invalid_url' };
    }

    return { ok: true };
  }

  private async enrichJobs(jobs: Job[], stats: JobProcessResult): Promise<Job[]> {
    if (jobs.length === 0) return jobs;

    const source = jobs[0]?.source ?? 'unknown';
    const policy = getSourcePolicy(source);
    const output: Job[] = [];
    let totalChars = 0;
    let attemptedEnrichment = 0;
    let linkedInEnrichmentAttempts = 0;
    let linkedInEnrichmentFails = 0;

    console.log(chalk.dim('  ⤷ Processing job details through shared pipeline...'));

    if (!policy.enrich || policy.maxEnrich <= 0) {
      for (const job of jobs) {
        const currentDescription = cleanDescription(job.description || '');
        totalChars += currentDescription.length;
        output.push({ ...job, description: currentDescription });
      }

      stats.avgDescriptionChars = jobs.length ? Math.round(totalChars / jobs.length) : 0;
      stats.extractionMethods['enrichment:disabled'] = jobs.length;

      if (policy.warnWhenDisabled !== false) {
        stats.warnings.push('enrichment_disabled_by_source_policy');
      }

      console.log(chalk.dim(
        `  ⤷ Shared processing enrichment skipped by source policy: enriched=0/${jobs.length} failed=0 avgChars=${stats.avgDescriptionChars}`
      ));

      return output;
    }

    const extractor = new DetailExtractor(this.config);
    const concurrency = Math.max(1, policy.concurrency);

    try {
      for (let i = 0; i < jobs.length; i += concurrency) {
        const batch = jobs.slice(i, i + concurrency);
        const enriched = await Promise.all(batch.map(async job => {
          const currentDescription = cleanDescription(job.description || '');
          const currentValidation = validateDescription(currentDescription, job.company, job.title);
          const isLinkedIn = isLinkedInSource(job.source);
          const preserveLinkedIn =
            isLinkedIn &&
            job.jobType !== 'UNKNOWN' &&
            hasUsableDescription(job, currentDescription, LINKEDIN_MIN_PRESERVE_CHARS);

          if (preserveLinkedIn) {
            stats.extractionMethods['linkedin:preserved'] = (stats.extractionMethods['linkedin:preserved'] ?? 0) + 1;
            totalChars += currentDescription.length;
            if (TRACE) {
              console.log(chalk.gray(`     ↳ preserved usable LinkedIn description: ${job.title} @ ${job.company} (${currentDescription.length} chars)`));
            }
            return { ...job, description: currentDescription };
          }

          const shouldTryDetail = !currentValidation.ok || currentDescription.length < 700;
          if (!shouldTryDetail) {
            totalChars += currentDescription.length;
            return { ...job, description: currentDescription };
          }

          if (attemptedEnrichment >= policy.maxEnrich) {
            stats.extractionMethods['enrichment:cap_reached'] = (stats.extractionMethods['enrichment:cap_reached'] ?? 0) + 1;
            totalChars += currentDescription.length;
            return { ...job, description: currentDescription };
          }

          attemptedEnrichment++;
          if (isLinkedIn) linkedInEnrichmentAttempts++;
          const detail = await extractor.extract(job, policy.attempts);

          const method = extractionMethodKey(detail.selector);
          const acceptedDescription =
            detail.success &&
            shouldAcceptEnrichedDescription(job, currentDescription, detail.description);
          const normalizedType = normalizeDetailJobType(detail.jobType);
          const typeImproved = Boolean(normalizedType && normalizedType !== job.jobType);

          if (detail.success && (acceptedDescription || typeImproved)) {
            stats.enriched++;
            stats.extractionMethods[method] = (stats.extractionMethods[method] ?? 0) + 1;
            const nextDescription = acceptedDescription
              ? cleanDescription(detail.description)
              : currentDescription;
            totalChars += nextDescription.length;
            if (TRACE) {
              console.log(chalk.gray(`     ↳ enriched: ${job.title} @ ${job.company} (${detail.chars} chars via ${method})`));
            }
            return {
              ...job,
              description: nextDescription,
              ...(normalizedType ? { jobType: normalizedType } : {}),
            };
          }

          if (isLinkedIn && !acceptedDescription && !typeImproved) {
            linkedInEnrichmentFails++;
          }

          if (!detail.success) {
            stats.enrichmentFailed++;
            stats.extractionMethods[`failed:${method}`] = (stats.extractionMethods[`failed:${method}`] ?? 0) + 1;
          }

          const fallback = currentDescription || detail.description;
          totalChars += fallback.length;
          return { ...job, description: fallback };
        }));

        output.push(...enriched);
      }
    } finally {
      await extractor.close().catch(() => { });
    }

    stats.avgDescriptionChars = jobs.length ? Math.round(totalChars / jobs.length) : 0;

    const attempted = stats.enriched + stats.enrichmentFailed;
    const failRate = attempted > 0 ? stats.enrichmentFailed / attempted : 0;
    const divCount = stats.extractionMethods.div ?? 0;

    if (attemptedEnrichment >= policy.maxEnrich && policy.maxEnrich < jobs.length) {
      stats.warnings.push(`enrichment_capped:${policy.maxEnrich}/${jobs.length}`);
    }
    if (failRate >= 0.5 && attempted >= 5) stats.warnings.push(`high_enrichment_failure_rate:${Math.round(failRate * 100)}%`);
    if (linkedInEnrichmentAttempts > 0) {
      const linkedInFailRate = linkedInEnrichmentFails / linkedInEnrichmentAttempts;
      if (linkedInFailRate >= 0.5) {
        stats.warnings.push(`linkedin_enrichment_unstable:${linkedInEnrichmentFails}/${linkedInEnrichmentAttempts}:${Math.round(linkedInFailRate * 100)}%`);
      }
    }
    if (divCount >= Math.max(10, Math.ceil(jobs.length * 0.5))) stats.warnings.push(`div_extraction_dominant:${divCount}/${jobs.length}`);
    const largeDescriptionThreshold =
      source === 'SkipTheDrive' ? 9000 : 8000;

    if (stats.avgDescriptionChars > largeDescriptionThreshold) {
      stats.warnings.push(`large_avg_description:${stats.avgDescriptionChars}`);
    }
    console.log(chalk.dim(
      `  ⤷ Shared processing enrichment complete: enriched=${stats.enriched}/${attemptedEnrichment} failed=${stats.enrichmentFailed} avgChars=${stats.avgDescriptionChars}`
    ));

    return output;
  }

  async process(jobs: Job[], source: string): Promise<JobProcessResult> {
    const stats: JobProcessResult = {
      found: jobs.length,
      enriched: 0,
      enrichmentFailed: 0,
      avgDescriptionChars: 0,
      added: 0,
      duplicates: 0,
      skipped: 0,
      filtered: 0,
      descriptionUpdated: 0,
      skipReasons: emptySkipReasons(),
      extractionMethods: {},
      warnings: [],
      dbErrors: 0,
      quality: {
        badDescriptions: 0,
        missingCompany: 0,
        missingLocation: 0,
        enrichmentFailures: 0,
        warningRate: 0,
        rejectionRate: 0,
        duplicateRate: 0,
      },
    };

    const enrichedJobs = await this.enrichJobs(jobs, stats);
    const dbJobs: Prisma.JobCreateInput[] = [];

    let missingCompanyCount = 0;
    let missingLocationCount = 0;

    for (const job of enrichedJobs) {
      if (!job.company?.trim()) missingCompanyCount++;
      if (!job.location?.trim()) missingLocationCount++;

      const base = this.validateBase(job);
      if (base.ok === false) {
        inc(stats, base.reason);
        if (TRACE) console.log(chalk.gray(`   ⏭ ${base.reason}: ${job.title || '(missing title)'} @ ${job.company || '(missing company)'}`));
        continue;
      }

      const desc = validateDescription(job.description || '', job.company, job.title);
      if (desc.ok === false) {
        inc(stats, desc.reason);
        if (TRACE) console.log(chalk.gray(`   ⏭ ${desc.reason}: ${job.title} @ ${job.company}${desc.detail ? ` (${desc.detail})` : ''}`));
        continue;
      }

      const geo = validateUSRemote(job);
      if (geo.ok === false) {
        inc(stats, geo.reason);
        stats.filtered++;
        if (TRACE) console.log(chalk.gray(`   ⏭ ${geo.reason}: ${job.title} @ ${job.company}`));
        continue;
      }

      dbJobs.push(toDbJob(job));
    }

    stats.quality = calculateQuality(stats, missingCompanyCount, missingLocationCount);

    if (dbJobs.length === 0) {
      console.log(chalk.yellow(`   ⚠️  ${source}: no jobs passed shared processor`));
      return stats;
    }

    try {
      const saved = await this.jobService.saveJobs(dbJobs);
      stats.added = saved.added;
      stats.duplicates = saved.duplicates;
      stats.skipped += saved.skipped;
      stats.descriptionUpdated = saved.descriptionUpdated ?? 0;
    } catch (err: any) {
      stats.dbErrors++;
      stats.warnings.push(`db_save_failed:${err?.code || err?.message || 'unknown'}`);
      console.error(chalk.red(`   ✖ DB save failed for ${source}: ${err?.message || err}`));
    }

    return stats;
  }
}