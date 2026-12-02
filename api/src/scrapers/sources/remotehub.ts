import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { JobBoardScraper } from '../base';
import { buildJob, cleanDescription, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class RemoteHubScraper extends JobBoardScraper {
  async scrape(query: string, pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    await this.initialize();
    const page = await this.createPage();
    try {
      for (let p = 1; p <= pages; p++) {
        const url = `https://www.remotehub.com/jobs/search?search=${encodeURIComponent(query)}&location_type=remote&country=United+States&page=${p}`;
        console.log(chalk.dim(`  [RemoteHub] page ${p} → ${url}`));
        await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: 25000,
        });

        await page
          .waitForSelector('mat-card.mat-card', { timeout: 12000 })
          .catch(() => { });
        await this.sleep(this.config.delay * 2);

        const $ = cheerio.load(await page.content());
        $('mat-card.mat-card').each((_, el) => {
          const $el = $(el);
          const title = $el.find('.title.primary').text().trim();
          const company = $el.find('.account-name').text().trim();
          const location = $el.find('.location .text').text().trim() || 'Remote, USA';
          const salary = cleanHtml($el.find('.mat-chip.blue-2').html() || '');
          const description = cleanDescription(cleanHtml($el.find('.description').html() || ''));
          let href = $el.find('.entity-detailed-link').attr('href') || '';
          if (href && !href.startsWith('http')) href = `https://www.remotehub.com${href}`;
          this.pushIfValid(jobs, buildJob({ title, company, location, salary, description, url: href, source: 'RemoteHub' }), fc);
        });
        console.log(chalk.gray(`     → page ${p}: kept=${jobs.length} filtered=${fc.n}`));
      }
    } catch (e: any) {
      const msg = `[RemoteHub] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    } finally { await page.close(); await this.close(); }
    return { source: 'RemoteHub', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
