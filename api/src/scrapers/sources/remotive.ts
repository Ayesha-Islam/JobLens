import chalk from 'chalk';
import { httpsGet } from '../http';
import { JobBoardScraper } from '../base';
import { buildJob, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class RemotiveScraper extends JobBoardScraper {
  async scrape(query: string, _pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    try {
      const apiUrl = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=150`;
      console.log(chalk.dim(`  [Remotive] API (direct) → ${apiUrl}`));

      const rawText = await httpsGet(apiUrl, this.config.timeout);

      if (rawText.trim().startsWith('<')) {
        errors.push('[Remotive] API returned HTML (bot-detection page) — skipping');
        console.warn(chalk.yellow(`  ⚠ [Remotive] Got HTML instead of JSON — Cloudflare may be blocking`));
        return { source: 'Remotive', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
      }

      let apiData: any;
      try { apiData = JSON.parse(rawText); } catch {
        errors.push('[Remotive] Failed to parse API JSON response');
        return { source: 'Remotive', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
      }

      const postings: any[] = apiData.jobs || [];
      console.log(chalk.dim(`  [Remotive] API returned ${postings.length} jobs`));

      for (const post of postings) {
        const location = post.candidate_required_location || 'Remote';
        this.pushIfValid(jobs, buildJob({
          title: post.title || '',
          company: post.company_name || '',
          location,
          salary: post.salary || '',
          jobType: post.job_type || '',
          description: cleanHtml(post.description || ''),
          url: post.url || '',
          source: 'Remotive',
          postedDate: post.publication_date || '',
          companyLogo: post.logo || '',
          categories: post.tags || [],
        }), fc);
      }
      console.log(chalk.gray(`     → kept=${jobs.length} filtered=${fc.n}`));
    } catch (e: any) {
      const msg = `[Remotive] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    }
    return { source: 'Remotive', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
