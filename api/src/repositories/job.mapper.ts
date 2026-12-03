import type { Prisma } from '@prisma/client';
import type { Job } from '../domain/job';
import { toPrismaJobType } from '../domain/job-type';
import { normalizeLocationKey } from '../lib/location';
import { cleanDescription } from '../pipeline/description';

export function toDbJob(job: Job): Prisma.JobCreateInput {
  let postedAt: Date | undefined;
  try {
    postedAt = job.postedAt ? new Date(job.postedAt) : undefined;
    if (postedAt && isNaN(postedAt.getTime())) postedAt = undefined;
  } catch {
    postedAt = undefined;
  }

  const companyKey = job.company.toLowerCase().trim();
  const positionKey = job.title.toLowerCase().trim();
  const locationKey = (() => {
    const raw = (job.location ?? 'remote').toLowerCase().trim();

    const normalized = raw
      .replace(/[🌏🌎🌍🇺🇸]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (
      normalized === '' ||
      normalized === 'remote' ||
      normalized === 'remote us' ||
      normalized === 'us remote' ||
      normalized === 'remote (us)' ||
      normalized === 'remote - us' ||
      normalized === 'remote - united states' ||
      normalized === 'remote, usa' ||
      normalized === 'remote usa' ||
      normalized === 'remote worldwide' ||
      normalized === 'fully remote' ||
      normalized === '100% remote' ||
      normalized === 'remote-first' ||
      normalized === 'remote first' ||
      normalized === 'distributed' ||
      normalized === 'anywhere' ||
      normalized === 'anywhere in the world' ||
      normalized === 'worldwide' ||
      normalized === 'probably worldwide' ||
      normalized === 'global' ||
      normalized === 'work from anywhere'
    ) return 'remote';

    return normalized || raw;
  })();

  return {
    position: job.title,
    company: job.company,
    location: job.location || null,
    salary: (job.salary && /[\d$\u20ac\u00a3\u00a5\u20b9]/.test(job.salary)) ? job.salary : null,
    type: toPrismaJobType(job.jobType),
    url: job.url,
    source: job.source,
    description: job.description?.trim() || null,
    companyKey,
    positionKey,
    locationKey,
    ...(postedAt ? { postedAt } : {}),
  };
}
