-- CreateIndex
CREATE INDEX "Job_isActive_postedAt_createdAt_idx" ON "Job"("isActive", "postedAt", "createdAt");
