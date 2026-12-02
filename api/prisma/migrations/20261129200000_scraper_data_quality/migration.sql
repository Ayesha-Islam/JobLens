ALTER TYPE "JobType" ADD VALUE 'FREELANCE';
ALTER TYPE "JobType" ADD VALUE 'UNKNOWN';

ALTER TABLE "Job"
  ADD COLUMN "salaryMin" INTEGER,
  ADD COLUMN "salaryMax" INTEGER,
  ADD COLUMN "salaryCurrency" TEXT,
  ADD COLUMN "salaryPeriod" TEXT,
  ADD COLUMN "lastSeenAt" TIMESTAMP(3);

CREATE INDEX "Job_salaryMax_idx" ON "Job"("salaryMax");
CREATE INDEX "Job_lastSeenAt_idx" ON "Job"("lastSeenAt");
