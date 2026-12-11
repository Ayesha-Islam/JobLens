import chalk from 'chalk';
import { db } from '../lib/prisma';
import { JobProcessor, type JobProcessResult } from '../services/job.processor';
import type { ScraperOptions } from '../domain/job';
import type { ScraperResult, ScrapeRunResult, SourceHealth, RunHealth } from '../domain/scrape';
import { JobBoardScraper } from './base';
import { WeWorkRemotelyScraper } from './sources/weworkremotely';
import { RemoteOKScraper } from './sources/remoteok';
import { RemotiveScraper } from './sources/remotive';
import { YCombinatorScraper } from './sources/ycombinator';
import { NoDeskScraper } from './sources/nodesk';
import { HubstaffTalentScraper } from './sources/hubstaff';
import { SkipTheDriveScraper } from './sources/skipthedrive';
import { RemoteHubScraper } from './sources/remotehub';
import { LinkedInScraper } from './sources/linkedin';

function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.0s';
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function truncateCell(value: string, max = 22): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

function pad(value: string | number, width: number, align: 'left' | 'right' = 'left'): string {
  const str = String(value);
  if (str.length >= width) return str;
  return align === 'right' ? str.padStart(width) : str.padEnd(width);
}

function compactRecord(record: Record<string, number> | undefined): string {
  if (!record) return '-';
  const items = Object.entries(record).filter(([, count]) => count > 0);
  if (items.length === 0) return '-';
  return items.map(([key, count]) => `${key}:${count}`).join(', ');
}

function isDbError(message = ''): boolean {
  return /db\.prisma\.io|Prisma|P1008|SocketTimeout|DATABASE|scrapeLog|findFirst|job\.update/i.test(message);
}

interface IJobService {
  saveJobs(jobs: unknown[]): Promise<{
    added: number;
    duplicates: number;
    skipped: number;
    descriptionUpdated: number;
  }>;
}

type ScrapeJobConfig = {
  source: string;
  scraper: JobBoardScraper;
  query: string;
  pages?: number;
};

function normalizeSourceName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export class ScraperManager {
  private config: ScraperOptions;
  private processor: JobProcessor;

  constructor(
    _container: any,
    _cache: any,
    private jobService: IJobService,
    config: ScraperOptions = {}
  ) {
    this.config = config;
    this.processor = new JobProcessor(this.jobService, this.config);
  }

  protected getScrapeJobs(): ScrapeJobConfig[] {
    const jobs: ScrapeJobConfig[] = [
      { source: 'We Work Remotely', scraper: new WeWorkRemotelyScraper(this.config), query: 'developer', pages: 2 },
      { source: 'RemoteOK', scraper: new RemoteOKScraper(this.config), query: 'developer', pages: 1 },
      { source: 'Remotive', scraper: new RemotiveScraper(this.config), query: 'engineer', pages: 1 },
      { source: 'Y Combinator', scraper: new YCombinatorScraper(this.config), query: 'software', pages: 1 },
      { source: 'Hubstaff Talent', scraper: new HubstaffTalentScraper(this.config), query: 'developer', pages: 1 },
      { source: 'SkipTheDrive', scraper: new SkipTheDriveScraper(this.config), query: 'developer', pages: 1 },
      { source: 'LinkedIn', scraper: new LinkedInScraper(this.config), query: 'software engineer', pages: 2 },
    ];

    if (process.env.ENABLE_EXPERIMENTAL_SOURCES === 'true') {
      jobs.splice(4, 0, { source: 'NoDesk', scraper: new NoDeskScraper(this.config), query: 'remote', pages: 1 });
    }

    return jobs;
  }

  private findScrapeJob(source: string): ScrapeJobConfig | null {
    const requested = normalizeSourceName(source);

    return this.getScrapeJobs().find(job => {
      const displayName = normalizeSourceName(job.source);
      const className = normalizeSourceName((job.scraper as any).constructor?.name ?? '').replace(/scraper$/, '');
      return displayName === requested || className === requested;
    }) ?? null;
  }

  private getSourceHealth(result: ScraperResult, processed: JobProcessResult): SourceHealth {
    if (result.errors.length > 0 || processed.dbErrors > 0) return 'DEGRADED';
    if (result.jobs.length === 0) return 'DEGRADED';
    if (processed.found > 0 && processed.found === processed.skipped && processed.added === 0 && processed.duplicates === 0) return 'DEGRADED';
    if (processed.found > 0 && processed.enrichmentFailed >= Math.ceil(processed.found * 0.75)) return 'DEGRADED';
    if (processed.warnings.some(w => !w.startsWith('enrichment_capped:'))) return 'DEGRADED';
    return 'OK';
  }

  private iconForHealth(health: SourceHealth): string {
    if (health === 'OK') return chalk.green('OK');
    if (health === 'DEGRADED') return chalk.yellow('DEGRADED');
    return chalk.red('FAILED');
  }

  private printSourceSummary(source: string, result: ScraperResult, processed: JobProcessResult, health: SourceHealth): void {
    const skipSummary = compactRecord(processed.skipReasons);
    const extractionSummary = compactRecord(processed.extractionMethods);
    const newJobsPct = processed.added === 0 ? 0 : Math.round((processed.added / Math.max(1, result.jobs.length)) * 100);

    console.log(chalk.green(
      `  ✔ ${source}: health=${health} found=${result.jobs.length} new=${processed.added} existing=${processed.duplicates} dropped_at_source=${result.filtered} rejected=${processed.filtered + processed.skipped} enriched=${processed.enriched}/${processed.enriched + processed.enrichmentFailed + (processed.extractionMethods['enrichment:disabled'] ?? 0)} avgChars=${processed.avgDescriptionChars} time=${formatMs(result.durationMs)}`
    ));

    if (skipSummary !== '-') console.log(chalk.gray(`     skip reasons: ${skipSummary}`));
    if (processed.warnings.length > 0) console.log(chalk.yellow(`     quality warnings: ${processed.warnings.join(', ')}`));
    if (extractionSummary !== '-') console.log(chalk.gray(`     extraction: ${extractionSummary}`));
    console.log(chalk.gray(`     source ROI: ${source}: ${result.jobs.length} found → ${processed.added} new = ${newJobsPct}%`));
    if (processed.duplicates > 0) console.log(chalk.gray(`     ${source}: ${processed.duplicates} existing jobs refreshed`));
    if (result.errors.length > 0) result.errors.forEach(e => console.warn(chalk.yellow(`     source warning: ${e}`)));
  }

  private async runScrapeJob(job: ScrapeJobConfig): Promise<ScrapeRunResult> {
    const { scraper, query, pages, source } = job;
    const name = (scraper as any).constructor?.name ?? source;
    console.log(chalk.blue(`\n▶ ${name}  query="${query}"  pages=${pages ?? 1}`));

    let runResult: ScrapeRunResult;
    try {
      const result = await scraper.scrape(query, pages);
      const processed = await this.processor.process(result.jobs, result.source);
      const health = this.getSourceHealth(result, processed);

      this.printSourceSummary(result.source, result, processed, health);

      runResult = {
        source: result.source,
        jobsFound: result.jobs.length,
        jobsAdded: processed.added,
        jobsDuplicate: processed.duplicates,
        jobsFiltered: processed.filtered,
        jobsDroppedAtSource: result.filtered,
        jobsSkipped: processed.skipped,
        jobsValidated: Math.max(0, result.jobs.length - processed.skipped),
        enriched: processed.enriched,
        enrichmentFailed: processed.enrichmentFailed,
        avgDescriptionChars: processed.avgDescriptionChars,
        descriptionUpdated: processed.descriptionUpdated,
        status: 'SUCCESS',
        health,
        errors: result.errors,
        warnings: processed.warnings,
        skipReasons: processed.skipReasons,
        extractionMethods: processed.extractionMethods,
        quality: processed.quality,
        dbErrors: processed.dbErrors,
        duration: result.durationMs,
      };
    } catch (e: any) {
      const msg = e?.message || String(e);
      console.error(chalk.red(`  ✖ ${name} failed: ${msg}`));

      runResult = {
        source,
        jobsFound: 0,
        jobsAdded: 0,
        jobsDuplicate: 0,
        jobsFiltered: 0,
        jobsDroppedAtSource: 0,
        jobsSkipped: 0,
        jobsValidated: 0,
        enriched: 0,
        enrichmentFailed: 0,
        avgDescriptionChars: 0,
        descriptionUpdated: 0,
        status: 'FAILED',
        health: 'FAILED',
        error: msg,
        errors: [msg],
        warnings: [],
        skipReasons: {},
        extractionMethods: {},
        quality: {
          badDescriptions: 0,
          missingCompany: 0,
          missingLocation: 0,
          enrichmentFailures: 0,
          warningRate: 0,
          rejectionRate: 0,
          duplicateRate: 0,
        },
        dbErrors: isDbError(msg) ? 1 : 0,
        duration: 0,
      };
    }

    try {
      await db.scrapeLog.create({
        data: {
          source: runResult.source,
          status: runResult.status,
          jobsFound: runResult.jobsFound,
          jobsAdded: runResult.jobsAdded,
          errorMessage:
            runResult.error ??
            (runResult.errors.length
              ? runResult.errors.join(' | ').slice(0, 1000)
              : null),
          durationMs: runResult.duration,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        chalk.red(`  ✖ Failed to persist scrape log for ${runResult.source}: ${message}`)
      );
      runResult.warnings.push(`scrape_log_write_failed: ${message}`);
      if (runResult.health !== 'FAILED') {
        runResult.health = 'DEGRADED';
      }
    }

    return runResult;
  }

  private getRunHealth(results: ScrapeRunResult[]): RunHealth {
    if (results.length === 0) return 'FAILED';
    const failed = results.filter(r => r.health === 'FAILED').length;
    const degraded = results.filter(r => r.health === 'DEGRADED').length;
    const completed = results.filter(r => r.status === 'SUCCESS' && r.jobsFound > 0).length;

    if (completed === 0) return 'FAILED';
    if (failed > 0 || degraded > 0 || results.some(r => r.dbErrors > 0)) return 'DEGRADED';
    return 'OK';
  }

  private printRunSummary(results: ScrapeRunResult[]): void {
    const totalFound = results.reduce((s, r) => s + r.jobsFound, 0);
    const totalAdded = results.reduce((s, r) => s + r.jobsAdded, 0);
    const totalDup = results.reduce((s, r) => s + r.jobsDuplicate, 0);
    const totalFiltered = results.reduce((s, r) => s + r.jobsFiltered, 0);
    const totalSkipped = results.reduce((s, r) => s + r.jobsSkipped, 0);
    const totalEnriched = results.reduce((s, r) => s + r.enriched, 0);
    const totalEnrichFailed = results.reduce((s, r) => s + r.enrichmentFailed, 0);
    const totalEnrichDisabled = results.reduce((s, r) => s + (r.extractionMethods['enrichment:disabled'] ?? 0), 0);
    const totalDbErrors = results.reduce((s, r) => s + r.dbErrors, 0);
    const totalSourceDropped = results.reduce((s, r) => s + r.jobsDroppedAtSource, 0);
    const sourceFailures = results.filter(r => r.health === 'FAILED').length;
    const degradedSources = results.filter(r => r.health === 'DEGRADED').length;
    const health = this.getRunHealth(results);

    const title = health === 'OK'
      ? chalk.green('OK')
      : health === 'DEGRADED'
        ? chalk.yellow('DEGRADED')
        : chalk.red('FAILED');

    console.log(chalk.bold.cyan('\n╔══════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║ SCRAPE RUN SUMMARY                           ║'));
    console.log(chalk.bold.cyan('╚══════════════════════════════════════════════╝'));
    console.log(`Status: ${title}`);
    if (health === 'DEGRADED') console.log(chalk.yellow('Reason: one or more sources had quality, network, or DB warnings'));
    if (health === 'FAILED') console.log(chalk.red('Reason: no usable scrape results were produced'));
    console.log('');
    console.log(`Sources attempted: ${results.length}`);
    console.log(`Sources failed:    ${sourceFailures}`);
    console.log(`Sources degraded:  ${degradedSources}`);
    console.log(`Jobs found:        ${totalFound}`);
    console.log(`New jobs added:          ${totalAdded}`);
    console.log(`Existing jobs refreshed: ${totalDup}`);
    console.log(`Rejected by validation/filtering: ${totalFiltered + totalSkipped}`);
    console.log(`Dropped at source (title/relevance): ${totalSourceDropped}`);
    console.log(`Filtered:                ${totalFiltered}`);
    console.log(`Skipped:                 ${totalSkipped}`);
    console.log(`Enrichment:              ${totalEnriched}/${totalEnriched + totalEnrichFailed + totalEnrichDisabled}`);
    console.log(`DB errors:               ${totalDbErrors}`);

    console.log(chalk.cyan('\n┌──────────────────────┬──────────┬───────┬───────┬───────┬──────┬──────────┬────────┬────────┐'));
    console.log(chalk.cyan('│ Source               │ Health   │ Found │ Added │ Dup   │ Skip │ Enrich   │ AvgChr │ Time   │'));
    console.log(chalk.cyan('├──────────────────────┼──────────┼───────┼───────┼───────┼──────┼──────────┼────────┼────────┤'));
    for (const r of results) {
      const healthCell = r.health === 'OK' ? 'OK' : r.health === 'DEGRADED' ? 'WARN' : 'FAIL';
      const enrichDenominator = r.enriched + r.enrichmentFailed + (r.extractionMethods['enrichment:disabled'] ?? 0);
      const line = `│ ${pad(truncateCell(r.source, 20), 20)} │ ${pad(healthCell, 8)} │ ${pad(r.jobsFound, 5, 'right')} │ ${pad(r.jobsAdded, 5, 'right')} │ ${pad(r.jobsDuplicate, 5, 'right')} │ ${pad(r.jobsSkipped, 4, 'right')} │ ${pad(`${r.enriched}/${enrichDenominator}`, 8)} │ ${pad(r.avgDescriptionChars, 6, 'right')} │ ${pad(formatMs(r.duration), 6)} │`;
      if (r.health === 'OK') console.log(chalk.green(line));
      else if (r.health === 'DEGRADED') console.log(chalk.yellow(line));
      else console.log(chalk.red(line));
    }
    console.log(chalk.cyan('└──────────────────────┴──────────┴───────┴───────┴───────┴──────┴──────────┴────────┴────────┘'));

    const qualityWarnings = results
      .filter(r => r.warnings.length > 0 || r.errors.length > 0 || r.error)
      .map(r => ({ source: r.source, warnings: [...r.warnings, ...r.errors, ...(r.error ? [r.error] : [])] }));

    const aggregateSkipReasons: Record<string, number> = {};
    for (const r of results) {
      for (const [reason, count] of Object.entries(r.skipReasons || {})) {
        if (!count) continue;
        aggregateSkipReasons[reason] = (aggregateSkipReasons[reason] ?? 0) + count;
      }
    }

    const topReasons = ['missing_us_signal', 'non_us_restricted', 'description_too_short', 'description_missing_job_keywords'];
    const topReasonLines = topReasons
      .filter(reason => aggregateSkipReasons[reason])
      .map(reason => `- ${reason}: ${aggregateSkipReasons[reason]}`);

    if (topReasonLines.length > 0) {
      console.log(chalk.cyan('\nTop rejection reasons:'));
      topReasonLines.forEach(line => console.log(chalk.cyan(line)));
    }

    if (qualityWarnings.length > 0) {
      console.log(chalk.yellow('\nQUALITY / INFRA WARNINGS'));
      for (const item of qualityWarnings) {
        console.log(chalk.yellow(`- ${item.source}: ${item.warnings.slice(0, 3).join(' | ')}`));
      }
    }

    const weakSources = results.filter(r => r.jobsFound > 0 && r.enrichmentFailed > r.enriched);
    if (weakSources.length > 0) {
      console.log(chalk.yellow('\nWEAK EXTRACTION SOURCES'));
      weakSources.forEach(r => console.log(chalk.yellow(`- ${r.source}: ${r.enrichmentFailed} enrichment failures vs ${r.enriched} successes`)));
    }

    console.log('');
  }

  async runAll(): Promise<ScrapeRunResult[]> {
    const results: ScrapeRunResult[] = [];

    for (const scrapeJob of this.getScrapeJobs()) {
      results.push(await this.runScrapeJob(scrapeJob));
    }

    this.printRunSummary(results);
    return results;
  }

  async runOne(source: string): Promise<ScrapeRunResult> {
    const match = this.findScrapeJob(source);

    if (!match) {
      return {
        source,
        jobsFound: 0,
        jobsAdded: 0,
        jobsDuplicate: 0,
        jobsFiltered: 0,
        jobsDroppedAtSource: 0,
        jobsSkipped: 0,
        jobsValidated: 0,
        enriched: 0,
        enrichmentFailed: 0,
        avgDescriptionChars: 0,
        descriptionUpdated: 0,
        status: 'FAILED',
        health: 'FAILED',
        error: `Unknown scraper source: ${source}`,
        errors: [`Unknown scraper source: ${source}`],
        warnings: [],
        skipReasons: {},
        extractionMethods: {},
        quality: {
          badDescriptions: 0,
          missingCompany: 0,
          missingLocation: 0,
          enrichmentFailures: 0,
          warningRate: 0,
          rejectionRate: 0,
          duplicateRate: 0,
        },
        dbErrors: 0,
        duration: 0,
      };
    }

    return this.runScrapeJob(match);
  }
}
