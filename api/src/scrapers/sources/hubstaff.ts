import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { JobBoardScraper } from '../base';
import { buildJob, cleanDescription, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class HubstaffTalentScraper extends JobBoardScraper {
  async scrape(query: string, pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    await this.initialize();
    const page = await this.createPage();
    try {
      for (let p = 1; p <= pages; p++) {
        const url = `https://talent.hubstaff.com/search/jobs?search%5Bkeywords%5D=${encodeURIComponent(query)}&search%5Bremote%5D=1&search%5Blocation%5D=United+States&page=${p}`;
        console.log(chalk.dim(`  [Hubstaff] page ${p} → ${url}`));
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.min(this.config.timeout, 25000) });
        await this.sleep(1000);
        const $ = cheerio.load(await page.content());
        $('div.main-details').each((_, el) => {
          const $el = $(el);
          const title = $el.find('a.name').text().trim();
          const company = $el.find('.job-company a').first().text().trim();
          const location = $el.find('.job-company .location').text().trim() || 'Remote, USA';
          const salary = cleanHtml($el.find('.pay-rate').html() || '');
          const description = cleanDescription(cleanHtml($el.find('.profil-bio').html() || ''));
          let href = $el.find('a.name').attr('href') || '';
          if (href && !href.startsWith('http')) href = `https://talent.hubstaff.com${href}`;
          const postedDate = $el.find('.a-tooltip').text().trim();
          const typeClass = $el.find('.label').first().attr('class') || '';
          const jobTypeMatch = typeClass.match(/label-(full_time|part_time|contract|freelance|internship)/);
          const jobType = jobTypeMatch ? jobTypeMatch[1] : '';
          this.pushIfValid(jobs, buildJob({ title, company, location, salary, jobType, description, url: href, source: 'Hubstaff Talent', postedDate }), fc);
        });
        console.log(chalk.gray(`     → page ${p}: kept=${jobs.length} filtered=${fc.n}`));
      }
    } catch (e: any) {
      const msg = `[Hubstaff] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    } finally { await page.close(); await this.close(); }
    return { source: 'Hubstaff Talent', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
