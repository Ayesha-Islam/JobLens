import type { Job } from './job';

export type SourceHealth = 'OK' | 'DEGRADED' | 'FAILED';
export type RunHealth = 'OK' | 'DEGRADED' | 'FAILED';

export type SkipReason =
  | 'missing_required_field'
  | 'invalid_url'
  | 'description_empty'
  | 'description_too_short'
  | 'description_nav_text'
  | 'description_missing_job_keywords'
  | 'description_bad_scrape'
  | 'enrichment_failed'
  | 'non_us_restricted'
  | 'missing_us_signal';

export interface ScraperResult {
  source: string;
  jobs: Job[];
  scrapedAt: string;
  durationMs: number;
  errors: string[];
  filtered: number;
}

export interface ScrapeRunResult {
  source: string;
  jobsFound: number;
  jobsAdded: number;
  jobsDuplicate: number;
  jobsFiltered: number;
  jobsDroppedAtSource: number;
  jobsSkipped: number;
  jobsValidated: number;
  enriched: number;
  enrichmentFailed: number;
  avgDescriptionChars: number;
  descriptionUpdated: number;
  status: 'SUCCESS' | 'FAILED';
  health: SourceHealth;
  error?: string;
  errors: string[];
  warnings: string[];
  skipReasons: Record<string, number>;
  extractionMethods: Record<string, number>;
  quality: {
    badDescriptions: number;
    missingCompany: number;
    missingLocation: number;
    enrichmentFailures: number;
    warningRate: number;
    rejectionRate: number;
    duplicateRate: number;
  };
  dbErrors: number;
  duration: number;
}
