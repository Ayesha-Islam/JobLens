import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { httpsGetWithRetry } from '../http';
import { JobBoardScraper } from '../base';
import { buildJob, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class LinkedInScraper extends JobBoardScraper {
  async scrape(query: string, pages = 2): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    const geoId = '103644278';
    const seenUrls = new Set<string>();

    for (let p = 0; p < pages; p++) {
      const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(query)}&location=United%20States&geoId=${geoId}&f_WT=2&start=${p * 25}`;
      console.log(chalk.dim(`  [LinkedIn] page ${p + 1} → ${url}`));

      try {
        const html = await httpsGetWithRetry(url, 15000, 2);
        const $ = cheerio.load(html);
        const cards = $('li, .base-search-card, [data-entity-urn]');
        let newOnPage = 0;

        cards.each((_, el) => {
          const $el = $(el);
          const title = cleanHtml(
            $el.find('h3.base-search-card__title').first().html() ||
            $el.find('[class*="job-title"]').first().html() ||
            $el.find('a.base-card__full-link').first().attr('aria-label') ||
            ''
          ).trim();

          const company = cleanHtml(
            $el.find('h4.base-search-card__subtitle a').first().html() ||
            $el.find('h4.base-search-card__subtitle').first().html() ||
            $el.find('[class*="company"]').first().html() ||
            ''
          ).trim();

          const location = cleanHtml(
            $el.find('span.job-search-card__location').first().html() ||
            $el.find('[class*="location"]').first().html() ||
            'Remote, United States'
          ).trim() || 'Remote, United States';

          let href =
            $el.find('a.base-card__full-link').first().attr('href') ||
            $el.find('a[href*="/jobs/view/"]').first().attr('href') ||
            '';
          if (href && href.includes('?')) href = href.split('?')[0];
          if (!href) { fc.n++; return; }
          const jobUrl = href.startsWith('http') ? href : `https://www.linkedin.com${href}`;
          if (seenUrls.has(jobUrl)) return;
          seenUrls.add(jobUrl);

          const postedDate =
            $el.find('time.job-search-card__listdate').first().attr('datetime') ||
            $el.find('time').first().attr('datetime') || '';
          const logo = $el.find('img.artdeco-entity-image').first().attr('data-delayed-url') || $el.find('img').first().attr('src') || '';

          this.pushIfValid(jobs, buildJob({
            title, company, location, url: jobUrl, source: 'LinkedIn', postedDate, companyLogo: logo,
          }), fc);
          newOnPage++;
        });

        console.log(chalk.gray(`     → page ${p + 1}: kept=${jobs.length} filtered=${fc.n} new=${newOnPage}`));
        if (newOnPage === 0) {
          console.log(chalk.dim(`  [LinkedIn] no results on page ${p + 1}, stopping`));
          break;
        }
      } catch (e: any) {
        const msg = `[LinkedIn] page ${p + 1}: ${e?.message || e}`;
        errors.push(msg);
        console.warn(chalk.yellow(`  ⚠ ${msg}`));
        if (p === 0) break;
      }

      if (p < pages - 1) await this.sleep(900 + Math.floor(Math.random() * 500));
    }

    return { source: 'LinkedIn', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
