import type { Prisma } from '@prisma/client';
import type { Job } from '../domain/job';
import { toPrismaJobType } from '../domain/job-type';
import { normalizeLocationKey } from '../lib/location';
import { parseSalary } from '../lib/salary';
import { cleanDescription } from '../pipeline/description';

export function toDbJob(job: Job): Prisma.JobCreateInput {
  let postedAt: Date | undefined;
  try {
    postedAt = job.postedAt ? new Date(job.postedAt) : undefined;
    if (postedAt && isNaN(postedAt.getTime())) postedAt = undefined;
  } catch {
    postedAt = undefined;
  }

  const company = job.company.trim();
  const position = job.title.trim();
  const location = job.location?.trim() || null;
  const parsedSalary = parseSalary(job.salary);

  return {
    position,
    company,
    location,
    salary: job.salary?.trim() || null,
    salaryMin: job.salaryMin ?? parsedSalary.min ?? null,
    salaryMax: job.salaryMax ?? parsedSalary.max ?? null,
    salaryCurrency: job.salaryCurrency ?? parsedSalary.currency,
    salaryPeriod: job.salaryPeriod ?? parsedSalary.period,
    type: toPrismaJobType(job.jobType),
    url: job.url.trim(),
    source: job.source.trim(),
    description: cleanDescription(job.description),
    companyKey: company.toLowerCase(),
    positionKey: position.toLowerCase(),
    locationKey: normalizeLocationKey(location),
    ...(postedAt ? { postedAt } : {}),
  };
}
