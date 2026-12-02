import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { JobBoardScraper } from '../base';
import { buildJob } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class NoDeskScraper extends JobBoardScraper {
  async scrape(query: string, pages = 2): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    await this.initialize();
    const page = await this.createPage();
    const seenUrls = new Set<string>();
    try {
      for (let p = 0; p < pages; p++) {
        const url = `https://nodesk.co/remote-jobs/?search=${encodeURIComponent(query)}&page=${p}`;
        console.log(chalk.dim(`  [NoDesk] page ${p + 1} → ${url}`));
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: this.config.timeout });
        await this.sleep(this.config.delay * 2);
        const $ = cheerio.load(await page.content());

        let newOnPage = 0;
        $('li.ais-Hits-item').each((_, el) => {
          const $el = $(el);
          const title = $el.find('h2 a').text().trim() || $el.find('h2').text().trim();
          const company = $el.find('h3').text().trim();
          const location = $el.find('.inline-flex h5, [class*="location"]').first().text().trim() || 'Remote';
          const logo = $el.find('img').attr('src') || '';
          let href = $el.find('h2 a').attr('href') || $el.find('a').first().attr('href') || '';
          if (href && !href.startsWith('http')) href = `https://nodesk.co${href}`;
          if (!href || seenUrls.has(href)) return;
          seenUrls.add(href);
          newOnPage++;
          this.pushIfValid(jobs, buildJob({ title, company, location, url: href, source: 'NoDesk', companyLogo: logo }), fc);
        });

        console.log(chalk.gray(`     → page ${p + 1}: kept=${jobs.length} filtered=${fc.n} new=${newOnPage}`));
        if (newOnPage === 0 && p > 0) { console.log(chalk.dim(`  [NoDesk] no new results on page ${p + 1}, stopping`)); break; }
      }
    } catch (e: any) {
      const msg = `[NoDesk] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    } finally { await page.close(); await this.close(); }
    return { source: 'NoDesk', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
