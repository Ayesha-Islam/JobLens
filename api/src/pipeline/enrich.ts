import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';
import chalk from 'chalk';
import type { Job, ScraperOptions } from '../domain/job';
import { cleanHtml } from '../lib/html';
import { cleanDescription } from './description';
import { isSafeOutboundUrl } from '../lib/url-safety';
import { LINKEDIN_MIN_REPLACEMENT_CHARS, isBadScrapedDescription, isLinkedInSource, isRemoteHubPageWrapper, textLooksLikeJobDescription } from './validation';

const TRACE = process.env.TRACE === 'true';

export interface DetailExtractionResult {
  success: boolean;
  description: string;
  jobType?: string;
  chars: number;
  reason?: string;
  selector?: string;
}

const DEFAULT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const SOURCE_SELECTORS: Record<string, string[]> = {
  'We Work Remotely': [
    '.listing-container',
    '[class*="listing-container"]',
    '.listing',
    'section',
    'main',
    'article',
  ],
  RemoteOK: [
    '[itemprop="description"]',
    '.description',
    '.markdown',
    '.html',
    '.job',
    'main',
    'article',
  ],
  Remotive: ['.job-description', '[class*="job-description"]', '.description', 'main', 'article'],
  'Y Combinator': ['.prose', '[class*="description"]', 'main', 'article'],
  NoDesk: [
    '.job-post-content',
    '.job-content',
    '.job-description',
    '[class*="job-description"]',
    '[class*="job-content"]',
    '[class*="content"]',
    'article',
    'main',
  ],
  'Hubstaff Talent': ['.job-description', '.description', '[class*="description"]', 'main', 'article'],
  SkipTheDrive: ['.entry-content', '.post-content', 'article', 'main'],
  RemoteHub: [
    'mat-card .description',
    '.mat-card .description',
    '[class*="job-description"]',
    '[class*="job-content"]',
    '[class*="description"]',
    '[class*="vacancy"]',
    '[class*="details"]',
    'article',
    'main',
  ],
  LinkedIn: [
    '.show-more-less-html__markup',
    '.description__text',
    '.jobs-description__content',
    '.jobs-description-content__text',
    '.jobs-box__html-content',
    '.jobs-description',
    '.job-details-jobs-unified-top-card__job-description',
    '[data-test-job-description]',
    '[class*="jobs-description"]',
    '[class*="show-more-less-html"]',
    '[class*="job-description"]',
    '[class*="description"]',
    'main',
  ],
};

const NO_GENERIC_DIV_FALLBACK_SOURCES = new Set([
  'NoDesk',
  'Hubstaff Talent',
  'SkipTheDrive',
  'RemoteHub',
]);

export function shouldUseGenericFallback(source: string): boolean {
  return !NO_GENERIC_DIV_FALLBACK_SOURCES.has(source);
}

export function extractionMethodKey(selector?: string): string {
  return selector?.trim() || 'unknown';
}

export type SourcePolicy = {
  enrich: boolean;
  concurrency: number;
  maxEnrich: number;
  attempts: number;
  warnWhenDisabled?: boolean;
};

const DEFAULT_SOURCE_POLICY: SourcePolicy = {
  enrich: true,
  concurrency: 2,
  maxEnrich: 25,
  attempts: 1,
};

const SOURCE_POLICIES: Record<string, SourcePolicy> = {

  'We Work Remotely': { enrich: false, concurrency: 1, maxEnrich: 50, attempts: 1, warnWhenDisabled: false },
  Remotive: { enrich: false, concurrency: 1, maxEnrich: 50, attempts: 1, warnWhenDisabled: false },


  RemoteOK: { enrich: true, concurrency: 1, maxEnrich: 50, attempts: 1 },
  'Y Combinator': { enrich: true, concurrency: 2, maxEnrich: 50, attempts: 1 },
  LinkedIn: { enrich: true, concurrency: 1, maxEnrich: 50, attempts: 1 },
  SkipTheDrive: { enrich: true, concurrency: 1, maxEnrich: 50, attempts: 1 },


  'Hubstaff Talent': { enrich: true, concurrency: 1, maxEnrich: 50, attempts: 1 },
  RemoteHub: { enrich: true, concurrency: 1, maxEnrich: 50, attempts: 1 },




  NoDesk: { enrich: false, concurrency: 1, maxEnrich: 0, attempts: 0, warnWhenDisabled: false },
};

export function getSourcePolicy(source: string): SourcePolicy {
  return SOURCE_POLICIES[source] ?? DEFAULT_SOURCE_POLICY;
}


export class DetailExtractor {
  private browser: Browser | null = null;
  constructor(private config: ScraperOptions = {}) { }
  private async init(): Promise<void> {
    if (this.browser) return;
    const noSandbox = process.env.PUPPETEER_NO_SANDBOX === 'true';
    this.browser = await puppeteer.launch({
      headless: this.config.headless ?? true,
      args: [
        ...(noSandbox ? ['--no-sandbox', '--disable-setuid-sandbox', '--no-zygote'] : []),
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--window-size=1920,1080',
        `--user-agent=${this.config.userAgent ?? DEFAULT_UA}`,
      ],
    });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  private async createPage(): Promise<Page> {
    await this.init();
    if (!this.browser) throw new Error('Browser did not initialize');
    const page = await this.browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent(this.config.userAgent ?? DEFAULT_UA);
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
    });

    await page.setRequestInterception(true);
    page.on('request', req => {
      const rt = req.resourceType();
      if (['image', 'media', 'font', 'stylesheet'].includes(rt)) req.abort();
      else if (!isSafeOutboundUrl(req.url())) req.abort();
      else req.continue();
    });

    return page;
  }

  private extractFromJsonLd(html: string): string {
    const $ = cheerio.load(html);
    const blocks = $('script[type="application/ld+json"]')
      .map((_, el) => $(el).text())
      .get();

    for (const block of blocks) {
      try {
        const parsed = JSON.parse(block);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item?.description && typeof item.description === 'string') {
            return item.description;
          }
          if (item?.['@graph'] && Array.isArray(item['@graph'])) {
            const hit = item['@graph'].find((x: any) => typeof x?.description === 'string');
            if (hit?.description) return hit.description;
          }
        }
      } catch {
      }
    }

    return '';
  }

  private extractJobTypeFromJsonLd(html: string): string | undefined {
    const $ = cheerio.load(html);
    const blocks = $('script[type="application/ld+json"]')
      .map((_, el) => $(el).text())
      .get();

    for (const block of blocks) {
      try {
        const parsed = JSON.parse(block);
        const items = Array.isArray(parsed) ? parsed : [parsed];

        for (const item of items) {
          const entries = [
            item,
            ...(Array.isArray(item?.['@graph']) ? item['@graph'] : []),
          ];

          for (const entry of entries) {
            const value = entry?.employmentType;
            if (typeof value === 'string' && value) return value;
            if (Array.isArray(value)) {
              const first = value.find((entry: unknown) => typeof entry === 'string');
              if (first) return first as string;
            }
          }
        }
      } catch {
      }
    }

    return undefined;
  }

  private extractFromHtmlBySelectors(
    html: string,
    selectors: string[],
    source: string
  ): { html: string; selector: string; score: number } {
    const $ = cheerio.load(html);
    const candidates: Array<{ html: string; text: string; selector: string; score: number }> = [];
    const scoreText = (text: string): number => {
      const t = text.toLowerCase();
      let score = Math.sqrt(text.length) * 50;
      if (/responsibilit|requirement|qualification|you will|about the role|what you/i.test(text)) {
        score += 1500;
      }

      if (/apply now|similar jobs|people also viewed|cookie|privacy policy|log in|sign up/i.test(text)) {
        score -= Math.max(3000, text.length * 0.75);
      }

      if (isRemoteHubPageWrapper(text)) {
        score -= Math.max(10000, text.length * 1.5);
      }

      if (source === 'NoDesk' && /remote jobs for digital working nomads|find the best remote jobs/i.test(t)) {
        score -= 3000;
      }

      if (source === 'RemoteOK' && /join remote ok|remote jobs for digital nomads/i.test(t)) {
        score -= 3000;
      }
      if (source === 'LinkedIn' && /join remote ok|remote jobs for digital nomads|find the best remote jobs/i.test(t)) {
        score -= 3000;
      }

      if (
        /join or sign in to find your next job|email or phone|forgot password|sign in with email|new to linkedin|by clicking continue to join or sign in/i.test(text)
      ) {
        score -= 10000;
      }
      return score;
    };

    const pushCandidate = (el: any, selector: string): void => {
      const $el = $(el);
      const text = $el.text().trim();
      if (text.length < 120) return;

      candidates.push({
        html: $el.html() || '',
        text,
        selector,
        score: scoreText(text),
      });
    };

    for (const sel of selectors) {
      $(sel).each((_, el) => pushCandidate(el, sel));
    }

    if (shouldUseGenericFallback(source)) {
      $('article, main, section, div').each((_, el) => {
        const text = $(el).text().trim();
        if (text.length >= 300) {
          pushCandidate(el, (el as any).tagName?.toLowerCase?.() || 'container');
        }
      });
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    return best
      ? { html: best.html, selector: best.selector, score: best.score }
      : { html: '', selector: '', score: 0 };
  }

  private extractLinkedInFallbackFromHtml(html: string, job: Job): { description: string; selector: string; chars: number } {
    const $ = cheerio.load(html);
    const candidates: Array<{ description: string; selector: string; score: number }> = [];
    const push = (raw: string, selector: string): void => {
      const description = cleanDescription(cleanHtml(raw));
      if (description.length < LINKEDIN_MIN_REPLACEMENT_CHARS) return;
      if (!textLooksLikeJobDescription(description, job.title)) return;
      if (isBadScrapedDescription(description, job.company)) return;

      let score = description.length;
      if (/responsibilit|requirement|qualification|about the role|you will|what you/i.test(description)) {
        score += 1500;
      }
      if (/sign in|join linkedin|people also viewed|similar jobs|jobs you may be interested/i.test(description)) {
        score -= 3000;
      }

      candidates.push({ description, selector, score });
    };

    $('meta[name="description"], meta[property="og:description"]').each((_, el) => {
      push($(el).attr('content') || '', 'linkedin:meta-description');
    });

    $(
      [
        '.show-more-less-html__markup',
        '.jobs-description__content',
        '.jobs-description-content__text',
        '.jobs-box__html-content',
        '[data-test-job-description]',
        '[class*="jobs-description"]',
        '[class*="job-description"]',
      ].join(',')
    ).each((_, el) => {
      push($(el).html() || $(el).text(), 'linkedin:fallback-selector');
    });

    $('script').each((_, el) => {
      const script = $(el).text();
      const matches = script.match(/"description"\s*:\s*"((?:\\.|[^"\\]){300,})"/g) || [];
      for (const match of matches.slice(0, 5)) {
        const rawValue = match.replace(/^"description"\s*:\s*"/, '').replace(/"$/, '');
        try {
          push(JSON.parse(`"${rawValue}"`), 'linkedin:script-description');
        } catch {
          push(rawValue, 'linkedin:script-description');
        }
      }
    });

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    return best
      ? { description: best.description, selector: best.selector, chars: best.description.length }
      : { description: '', selector: 'linkedin:fallback-none', chars: 0 };
  }

  private async extractOnce(job: Job): Promise<DetailExtractionResult> {
    const selectors = SOURCE_SELECTORS[job.source] || ['article', 'main', '.description', '[class*="description"]'];
    const page = await this.createPage();

    try {
      await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: this.config.timeout ?? 60000 });
      await page.waitForNetworkIdle({ idleTime: 700, timeout: 5000 }).catch(() => undefined);
      await new Promise(r => setTimeout(r, 500));

      const html = await page.content();
      const jsonLdJobType = this.extractJobTypeFromJsonLd(html);
      const jsonLd = cleanDescription(cleanHtml(this.extractFromJsonLd(html)));
      if (jsonLd.length >= 300 && textLooksLikeJobDescription(jsonLd, job.title)) {
        return { success: true, description: jsonLd, jobType: jsonLdJobType, chars: jsonLd.length, selector: 'json-ld' };
      }

      const raw = this.extractFromHtmlBySelectors(html, selectors, job.source);

      let description = cleanDescription(cleanHtml(raw.html));
      let selector = raw.selector;

      if (job.source === 'RemoteHub' && isRemoteHubPageWrapper(description)) {
        return {
          success: false,
          description,
          chars: description.length,
          reason: 'remotehub_page_wrapper_detected',
          selector,
        };
      }

      if (
        isLinkedInSource(job.source) &&
        (
          description.length < LINKEDIN_MIN_REPLACEMENT_CHARS ||
          !textLooksLikeJobDescription(description, job.title) ||
          isBadScrapedDescription(description, job.company)
        )
      ) {
        const fallback = this.extractLinkedInFallbackFromHtml(html, job);
        if (fallback.description.length > description.length) {
          description = fallback.description;
          selector = fallback.selector;
        }
      }

      if (description.length < LINKEDIN_MIN_REPLACEMENT_CHARS) {
        return { success: false, description, chars: description.length, reason: 'description_under_300_chars', selector };
      }

      if (!textLooksLikeJobDescription(description, job.title)) {
        return { success: false, description, chars: description.length, reason: 'description_missing_job_signal', selector };
      }

      if (isBadScrapedDescription(description, job.company)) {
        return { success: false, description, chars: description.length, reason: 'bad_scrape_text', selector };
      }

      return { success: true, description, jobType: jsonLdJobType, chars: description.length, selector };
    } catch (err: any) {
      return { success: false, description: '', chars: 0, reason: err?.message || String(err) };
    } finally {
      await page.close().catch(() => { });
    }
  }

  async extract(job: Job, attempts = 2): Promise<DetailExtractionResult> {
    let last: DetailExtractionResult = { success: false, description: '', chars: 0, reason: 'not_started' };

    for (let i = 0; i < attempts; i++) {
      last = await this.extractOnce(job);
      if (last.success) return last;
      if (i < attempts - 1) await new Promise(r => setTimeout(r, 700));
    }

    if (TRACE) {
      console.warn(chalk.yellow(
        `     ⚠ enrichment failed: ${job.title} @ ${job.company}: ${last.reason || 'unknown'} (${last.chars} chars)`
      ));
    }

    return last;
  }
}
