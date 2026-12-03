import { Container } from '../container';
import { Job, JobFilters, PaginatedResponse, JobStats } from '../types';
import type { Prisma } from '@prisma/client';
import chalk from 'chalk';
import { CacheService } from '../cache';
import { queryJobs, queryJobStats } from '../lib/job.sql';
import { toDisplayText } from '../lib/html';
import { JobRepository } from '../repositories/job.repository';

export class JobService {
  private repository: JobRepository;

  constructor(
    private container: Container,
    private cache: CacheService
  ) {
    this.repository = new JobRepository(container);
  }

  private sanitizeJobForResponse(job: Job): Job {
    if (job.description == null) return job;

    return {
      ...job,
      description: toDisplayText(job.description),
    };
  }

  private sanitizeJobPageForResponse(
    result: PaginatedResponse<Job>
  ): PaginatedResponse<Job> {
    result.data = result.data.map(job => this.sanitizeJobForResponse(job));
    return result;
  }

  async getJobs(
    page: number = 1,
    limit: number = 20,
    filters: JobFilters = {}
  ): Promise<PaginatedResponse<Job>> {
    const cacheKey = this.cache.generateKey('jobs', { page, limit, ...filters });

    const cached = await this.cache.get<PaginatedResponse<Job>>(cacheKey);
    if (cached) {
      console.log(chalk.gray('   📦 Cache hit'));
      return this.sanitizeJobPageForResponse(cached);
    }

    const result = this.sanitizeJobPageForResponse(
      await queryJobs(this.container.pool, page, limit, filters)
    );

    await this.cache.set(cacheKey, result, 300);
    return result;
  }

  async getJobById(id: string): Promise<Job | null> {
    const cacheKey = this.cache.generateKey('job', { id });

    const cached = await this.cache.get<Job>(cacheKey);
    if (cached) return this.sanitizeJobForResponse(cached);

    const job = await this.container.db.job.findUnique({ where: { id } });

    if (job) {
      const sanitized = this.sanitizeJobForResponse(job as Job);
      await this.cache.set(cacheKey, sanitized, 600);
      return sanitized;
    }

    return null;
  }

  async getStats(): Promise<JobStats> {
    const cacheKey = this.cache.generateKey('stats', {});

    const cached = await this.cache.get<JobStats>(cacheKey);
    if (cached) {
      console.log(chalk.gray('   📦 Stats cache hit'));
      return cached;
    }

    console.log(chalk.cyan('   🔄 Calculating fresh stats...'));

    const stats = await queryJobStats(this.container.pool);

    console.log(chalk.green(`   ✅ Stats: ${stats.total} total, ${stats.addedToday} added today`));

    await this.cache.set(cacheKey, stats, 1800);
    return stats;
  }

  async saveJobs(jobs: Prisma.JobCreateInput[]): Promise<{
    added: number;
    duplicates: number;
    skipped: number;
    descriptionUpdated: number;
  }> {
    const result = await this.repository.saveJobs(jobs);
    if (result.added > 0 || result.descriptionUpdated > 0) {
      await this.invalidateCaches();
    }
    return result;
  }

  async cleanupBadDescriptions(): Promise<{ updated: number; cleared: number }> {
    return this.repository.cleanupBadDescriptions();
  }

  async deactivateStaleJobs(days = 30): Promise<number> {
    const count = await this.repository.deactivateStaleJobs(days);
    if (count > 0) await this.invalidateCaches();
    return count;
  }

  async invalidateCaches(): Promise<void> {
    await Promise.all([
      this.cache.deletePattern('jobs:*'),
      this.cache.deletePattern('job:*'),
      this.cache.deletePattern('stats:*'),
    ]);
  }
}