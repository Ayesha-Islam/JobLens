import puppeteer, { Browser, Page } from 'puppeteer';
import { isSafeOutboundUrl } from '../lib/url-safety';
import type { Job, ScraperOptions } from '../domain/job';
import type { ScraperResult } from '../domain/scrape';

const DEFAULT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

export abstract class JobBoardScraper {
  private browser: Browser | null = null;
  protected config: Required<ScraperOptions>;

  constructor(config: ScraperOptions = {}) {
    this.config = {
      headless: config.headless ?? true,
      delay: config.delay ?? 1500,
      timeout: config.timeout ?? 60000,
      userAgent: config.userAgent ?? DEFAULT_UA,
      maxRetries: config.maxRetries ?? 3,
    };
  }

  async initialize(): Promise<void> {
    const noSandbox = process.env.PUPPETEER_NO_SANDBOX === 'true';
    this.browser = await puppeteer.launch({
      headless: this.config.headless,
      args: [
        ...(noSandbox ? ['--no-sandbox', '--disable-setuid-sandbox', '--no-zygote'] : []),
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--window-size=1920,1080',
        `--user-agent=${this.config.userAgent}`,
      ],
    });
  }

  async close(): Promise<void> {
    if (this.browser) { await this.browser.close(); this.browser = null; }
  }

  abstract scrape(query: string, pages?: number): Promise<ScraperResult>;

  protected async createPage(): Promise<Page> {
    if (!this.browser) throw new Error('Call initialize() first.');
    const page = await this.browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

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

  protected sleep(ms: number): Promise<void> {
    return new Promise(r => setTimeout(r, ms));
  }

  protected pushIfValid(jobs: Job[], candidate: Job | null, fc: { n: number }): void {
    if (candidate) jobs.push(candidate);
    else fc.n++;
  }
}
