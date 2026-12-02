import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { httpsGet } from '../http';
import { JobBoardScraper } from '../base';
import { buildJob, cleanDescription, cleanHtml, extractSalaryFromText } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class WeWorkRemotelyScraper extends JobBoardScraper {
  async scrape(query: string, _pages = 2): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };

    const feeds = [
      'https://weworkremotely.com/categories/remote-programming-jobs.rss',
      'https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss',
    ];

    for (const feedUrl of feeds) {
      try {
        console.log(chalk.dim(`  [WWR] RSS (direct) → ${feedUrl}`));
        const rawXml = await httpsGet(feedUrl, this.config.timeout);

        if (rawXml.trim().startsWith('<html') || rawXml.trim().startsWith('<!DOCTYPE')) {
          console.warn(chalk.yellow(`  ⚠ [WWR] ${feedUrl.split('/').pop()}: got HTML instead of XML — skipping`));
          continue;
        }

        const $ = cheerio.load(rawXml, { xmlMode: true });
        const countBefore = jobs.length;

        $('item').each((_, el) => {
          const $el = $(el);
          const rawTitle = $el.find('title').first().text().trim();
          const colonIdx = rawTitle.indexOf(': ');
          const company = colonIdx > -1 ? rawTitle.substring(0, colonIdx).trim() : '';
          const title = colonIdx > -1 ? rawTitle.substring(colonIdx + 2).trim() : rawTitle;
          const jobUrl = $el.find('guid').text().trim() || $el.children('link').text().trim() || '';
          const postedDate = $el.find('pubDate').text().trim();
          const region = $el.find('region').text().trim() || 'Remote, USA';

          const rawCdata = $el.find('description').text();
          const $inner = cheerio.load(rawCdata);
          const listingHtml = $inner('.listing-container').html()
            || $inner('[class*="listing"]').html()
            || rawCdata;
          const description = cleanDescription(cleanHtml(listingHtml));

          if (query && !title.toLowerCase().includes(query.toLowerCase()) &&
            !description.toLowerCase().includes(query.toLowerCase())) return;

          this.pushIfValid(jobs, buildJob({
            title, company, location: region, description,
            salary: extractSalaryFromText(description),
            url: jobUrl, source: 'We Work Remotely', postedDate,
          }), fc);
        });

        console.log(chalk.gray(`  [WWR] ${feedUrl.split('/').pop()}: items=${$('item').length} new=${jobs.length - countBefore} filtered=${fc.n}`));
        await this.sleep(500);
      } catch (e: any) {
        const msg = `[WWR] ${feedUrl.split('/').pop()}: ${e?.message || e}`;
        errors.push(msg);
        console.error(chalk.red(`  ✖ ${msg}`));
      }
    }

    return { source: 'We Work Remotely', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
