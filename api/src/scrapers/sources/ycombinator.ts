import chalk from 'chalk';
import { JobBoardScraper } from '../base';
import { buildJob } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class YCombinatorScraper extends JobBoardScraper {
  async scrape(query: string, pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    await this.initialize();
    const page = await this.createPage();
    try {
      for (let p = 1; p <= pages; p++) {
        const url = `https://www.ycombinator.com/jobs?query=${encodeURIComponent(query)}&remote=true&usOnly=true&page=${p}`;
        console.log(chalk.dim(`  [YC] page ${p} → ${url}`));
        
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.min(this.config.timeout, 20000) });
        
        await page.waitForSelector('[id^="WaasLandingPage-react-component-"]', { timeout: Math.min(8000, this.config.timeout) }).catch(() => { });
        await this.sleep(Math.max(500, Math.floor(this.config.delay / 2)));

        const dataPage = await page.evaluate(() => {
          const el = document.querySelector('[id^="WaasLandingPage-react-component-"]');
          return el ? el.getAttribute('data-page') : null;
        });

        if (!dataPage) { const msg = '[YC] data-page attribute not found'; errors.push(msg); console.warn(chalk.yellow(`  ⚠ ${msg}`)); continue; }

        let postings: any[] = [];
        try { postings = JSON.parse(dataPage)?.props?.jobPostings || []; } catch {
          const msg = '[YC] Failed to parse data-page JSON'; errors.push(msg); console.warn(chalk.yellow(`  ⚠ ${msg}`)); continue;
        }

        for (const posting of postings) {
          this.pushIfValid(jobs, buildJob({
            title: posting.title,
            company: posting.companyName,
            location: posting.location || 'Remote, USA',
            salary: posting.salaryRange || '',
            jobType: posting.type || '',
            description: posting.companyOneLiner || '',
            url: posting.url ? `https://www.ycombinator.com${posting.url}` : '',
            source: 'Y Combinator',
            postedDate: posting.createdAt || '',
            companyLogo: posting.companyLogoUrl || '',
            categories: posting.tags || [],
          }), fc);
        }
        console.log(chalk.gray(`     → page ${p}: kept=${jobs.length} filtered=${fc.n}`));
      }
    } catch (e: any) {
      const msg = `[YC] ${e?.message || e}`; errors.push(msg); console.error(chalk.red(`  ✖ ${msg}`));
    } finally { await page.close(); await this.close(); }
    return { source: 'Y Combinator', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
