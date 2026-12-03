import chalk from 'chalk';
import { CacheService } from '../cache';
import { JobService } from '../services/job.svc';
import { db } from '../lib/prisma';
import { ScraperManager } from '../scrapers/manager';
import type { ScrapeRunResult } from '../domain/scrape';
import type { ScraperOptions } from '../domain/job';
import container from '../container';

async function buildCache(): Promise<CacheService> {
  const cache = new CacheService();
  try {
    await cache.connect();
    console.log(chalk.green('  ✔ Cache connected'));
  } catch {
    console.warn(chalk.yellow('  ⚠ Redis unavailable — cache ops will be no-ops (scrape will still save to DB)'));
  }
  return cache;
}

async function main() {
  console.log(chalk.bold.cyan('\n╔═══════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║  JOB SCRAPER  —  US Remote Jobs Only         ║'));
  console.log(chalk.bold.cyan('╚═══════════════════════════════════════════════╝\n'));

  try {
    await db.$connect();
    console.log(chalk.green('  ✔ Database connected\n'));
  } catch (err: any) {
    console.error(chalk.red('  ✖ Failed to connect to database:'), err?.message || err);
    console.error(chalk.red('    Check DATABASE_URL in your .env file'));
    process.exit(1);
  }

  const cache = await buildCache();
  const jobService = new JobService(container, cache);
  const manager = new ScraperManager(null, null, jobService, { headless: true } as ScraperOptions);

  console.log(chalk.cyan('Starting scrape run across configured job boards...\n'));
  const t0 = Date.now();

  let results: ScrapeRunResult[] = [];
  try {
    results = await manager.runAll();

  } finally {
    await Promise.allSettled([
      db.$disconnect(),
      cache.disconnect().catch(() => { }),
    ]);
    console.log(chalk.dim('\n  Connections closed'));
  }

  const totalTime = ((Date.now() - t0) / 1000 / 60).toFixed(1);
  console.log(chalk.gray(`
Total runtime: ${totalTime} minutes`));

  const failed = results.filter(r => r.health === 'FAILED');
  const degraded = results.filter(r => r.health === 'DEGRADED');
  const dbErrors = results.reduce((sum, r) => sum + r.dbErrors, 0);

  if (failed.length > 0 || degraded.length > 0 || dbErrors > 0) {
    console.log(chalk.bold.yellow('\n⚠ Done with issues — review warnings above.\n'));
  } else {
    console.log(chalk.bold.cyan('\n✅ Done — scrape completed successfully.\n'));
  }
  process.exit(0);
}

main().catch(err => {
  console.error(chalk.red('\n✖ Fatal error:'), err);
  process.exit(1);
});
