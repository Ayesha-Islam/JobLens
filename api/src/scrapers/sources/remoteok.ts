import * as cheerio from 'cheerio';
import chalk from 'chalk';
import { httpsGet } from '../http';
import { JobBoardScraper } from '../base';
import { buildJob, cleanDescription, cleanHtml } from '../job-builder';
import type { Job } from '../../domain/job';
import type { ScraperResult } from '../../domain/scrape';

export class RemoteOKScraper extends JobBoardScraper {
  async scrape(query: string, pages = 1): Promise<ScraperResult> {
    const t0 = Date.now(); const jobs: Job[] = []; const errors: string[] = []; const fc = { n: 0 };
    const seen = new Set<string>();

    
    
    try {
      const apiUrl = `https://remoteok.com/api?search=${encodeURIComponent(query)}&location=usa`;
      console.log(chalk.dim(`  [RemoteOK] API → ${apiUrl}`));
      const raw = await httpsGet(apiUrl, Math.min(this.config.timeout, 15000));

      if (!raw.trim().startsWith('[')) {
        errors.push('[RemoteOK] API returned non-JSON response; falling back to lightweight HTML scrape');
      } else {
        const rows: any[] = JSON.parse(raw).filter((x: any) => x && typeof x === 'object' && !x.legal);
        for (const post of rows) {
          if (jobs.length >= 50) break;
          const title = String(post.position || post.title || '').trim();
          const company = String(post.company || '').trim();
          const slug = post.slug || post.id || '';
          const url = String(post.url || (slug ? `https://remoteok.com/remote-jobs/${slug}` : '')).trim();
          if (!title || !company || !url || seen.has(url)) { fc.n++; continue; }
          seen.add(url);

          const location = cleanHtml(String(post.location || 'Remote, USA')).trim() || 'Remote, USA';
          const salaryMin = Number(post.salary_min) || undefined;
          const salaryMax = Number(post.salary_max) || undefined;
          const salarySource = post.salary || (
            salaryMin && salaryMax ? `$${salaryMin} - $${salaryMax}` :
            salaryMin ? `$${salaryMin}` :
            salaryMax ? `$${salaryMax}` : ''
          );
          const salary = cleanHtml(String(salarySource)).trim();
          const description = cleanDescription(cleanHtml(String(post.description || '')));
          const tags = Array.isArray(post.tags) ? post.tags.map(String) : [];
          const logo = String(post.logo || post.company_logo || '');
          const postedDate = String(post.date || post.epoch || '');

          this.pushIfValid(jobs, buildJob({
            title, company, location, salary, description, url,
            source: 'RemoteOK', postedDate, categories: tags, companyLogo: logo,
          }), fc);
        }
        console.log(chalk.gray(`     → api: kept=${jobs.length} filtered=${fc.n}`));
      }
    } catch (e: any) {
      errors.push(`[RemoteOK] API failed: ${e?.message || e}`);
      console.warn(chalk.yellow(`  ⚠ [RemoteOK] API failed, falling back to HTML: ${e?.message || e}`));
    }

    if (jobs.length === 0) {
      await this.initialize();
      const page = await this.createPage();
      try {
        for (let p = 1; p <= pages; p++) {
          const url = `https://remoteok.com/remote-jobs?search=${encodeURIComponent(query)}&location=usa&page=${p}`;
          console.log(chalk.dim(`  [RemoteOK] page ${p} → ${url}`));
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.min(this.config.timeout, 20000) });
          await this.sleep(800);

          const $ = cheerio.load(await page.content());
          const countBefore = jobs.length;
          const rows = $('tr.job, tr[data-id], tr[data-href], tr[data-url]');

          rows.each((_, el) => {
            const $el = $(el);
            let href = $el.attr('data-href') || $el.attr('data-url') || $el.find('a[href*="/remote-jobs/"]').first().attr('href') || '';
            if (!href) { fc.n++; return; }
            let jobUrl = href.startsWith('http') ? href : `https://remoteok.com${href.startsWith('/') ? '' : '/'}${href}`;
            jobUrl = jobUrl.split('#')[0];
            if (seen.has(jobUrl)) return;
            seen.add(jobUrl);

            const title = cleanHtml($el.find('h2, [itemprop="title"], .position').first().html() || '').trim();
            const company = cleanHtml($el.find('h3, .company, .companyLink h3, [itemprop="name"]').first().html() || '').trim();
            if (!title || !company) { fc.n++; return; }

            const location = cleanHtml($el.find('.location, [class*="location"]').first().html() || 'Remote, USA').trim() || 'Remote, USA';
            const salary = cleanHtml($el.find('.salary, [class*="salary"]').first().html() || '');
            const tags = $el.find('.tags a, .tag').map((_, t) => $(t).text().trim()).get().filter(Boolean);
            const logo = $el.find('img.logo, img').first().attr('src') || '';
            const postedDate = $el.find('time').first().attr('datetime') || '';
            const descHtml = $el.find('.expanded td, .description, .markdown, [itemprop="description"]').first().html() || '';
            const description = descHtml ? cleanDescription(cleanHtml(descHtml)) : '';

            this.pushIfValid(jobs, buildJob({
              title, company, location, salary, description, url: jobUrl,
              source: 'RemoteOK', postedDate, categories: tags, companyLogo: logo,
            }), fc);
          });
          console.log(chalk.gray(`     → page ${p}: kept=${jobs.length} filtered=${fc.n} new=${jobs.length - countBefore}`));
        }
      } catch (e: any) {
        errors.push(`[RemoteOK] HTML fallback failed: ${e?.message || e}`);
        console.error(chalk.red(`  ✖ [RemoteOK] HTML fallback failed: ${e?.message || e}`));
      } finally {
        await page.close().catch(() => { });
        await this.close();
      }
    }

    if (jobs.length === 0) {
      errors.push('[RemoteOK] no jobs extracted from API or HTML fallback');
    }

    return { source: 'RemoteOK', jobs, scrapedAt: new Date().toISOString(), durationMs: Date.now() - t0, errors, filtered: fc.n };
  }
}
