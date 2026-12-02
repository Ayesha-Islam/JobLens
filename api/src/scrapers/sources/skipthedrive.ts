import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { JobBoardScraper } from '../base';
import { buildJob, cleanDescription, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class SkipTheDriveScraper extends JobBoardScraper {
  async scrape(query: string, pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    await this.initialize();
    const page = await this.createPage();
    try {
      for (let p = 1; p <= pages; p++) {
        const url = `https://www.skipthedrive.com/?s=${encodeURIComponent(query)}&paged=${p}`;
        console.log(chalk.dim(`  [SkipTheDrive] page ${p} → ${url}`));
        await page.goto(url, { waitUntil: 'networkidle2', timeout: this.config.timeout });
        await this.sleep(this.config.delay);
        const $ = cheerio.load(await page.content());
        $('.post-content').each((_, el) => {
          const $el = $(el);
          const title = $el.find('h2.post-title.entry-title a').text().trim();
          const company = $el.find('.custom_fields_company_name_display_search_results').text().replace(/^\s*\n?\s*\u00a0/, '').trim();
          const postedDate = $el.find('.custom_fields_job_date_display_search_results').text().trim();
          const allParaHtml = $el.find('.entry-content, .post-excerpt').html()
            || $el.find('p').map((_, p) => $(p).html()).get().join('\n')
            || '';
          const description = cleanDescription(cleanHtml(allParaHtml));
          const href = $el.find('h2.post-title.entry-title a').attr('href') || '';
          const jobType = $el.find('.custom_fields_job_type_inner').first().text().trim();
          const salary = $el.find('.custom_fields_compensation_inner').first().text().trim();
          this.pushIfValid(jobs, buildJob({ title, company, location: 'Remote', salary, jobType, description, url: href, source: 'SkipTheDrive', postedDate }), fc);
        });
        console.log(chalk.gray(`     → page ${p}: kept=${jobs.length} filtered=${fc.n}`));
      }
    } catch (e: any) {
      const msg = `[SkipTheDrive] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    } finally { await page.close(); await this.close(); }
    return { source: 'SkipTheDrive', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
