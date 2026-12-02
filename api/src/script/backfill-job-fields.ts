import { db } from '../lib/prisma';
import { parseSalary } from '../lib/salary';

async function main() {
  const jobs = await db.job.findMany({
    select: {
      id: true,
      salary: true,
      salaryMin: true,
      salaryMax: true,
      salaryCurrency: true,
      salaryPeriod: true,
    },
  });

  let salaryUpdated = 0;

  for (const job of jobs) {
    if (!job.salary || !job.salary.trim()) continue;

    const parsed = parseSalary(job.salary);

    if (
      parsed.min !== job.salaryMin ||
      parsed.max !== job.salaryMax ||
      parsed.currency !== job.salaryCurrency ||
      parsed.period !== job.salaryPeriod
    ) {
      await db.job.update({
        where: { id: job.id },
        data: {
          salaryMin: parsed.min ?? null,
          salaryMax: parsed.max ?? null,
          salaryCurrency: parsed.currency,
          salaryPeriod: parsed.period,
        },
      });
      salaryUpdated++;
    }
  }

  const lastSeenUpdated = await db.$executeRawUnsafe(
    'UPDATE "Job" SET "lastSeenAt" = "scrapedAt" WHERE "lastSeenAt" IS NULL'
  );

  const remoteHub = await db.job.updateMany({
    where: { source: 'RemoteHub' },
    data: { isActive: false },
  });

  console.log(`Salary updated: ${salaryUpdated}`);
  console.log(`lastSeenAt backfilled: ${lastSeenUpdated}`);
  console.log(`RemoteHub deactivated: ${remoteHub.count}`);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
