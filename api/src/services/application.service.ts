import { ApplicationStatus, Prisma, PrismaClient } from '@prisma/client';

export const APPLICATION_STATUSES = Object.values(ApplicationStatus);

export interface CreateApplicationInput {
  jobId: string;
  status?: ApplicationStatus;
  appliedAt?: Date;
  notes?: string | null;
}

export interface UpdateApplicationInput {
  status?: ApplicationStatus;
  appliedAt?: Date;
  notes?: string | null;
}

export interface ApplicationFilters {
  status?: ApplicationStatus;
  search?: string;
}

export type ApplicationWithJob = Prisma.JobApplicationGetPayload<{
  include: { job: true };
}>;

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) || (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export class ApplicationService {
  constructor(private db: PrismaClient) {}

  async create(
    userId: number,
    input: CreateApplicationInput
  ): Promise<ApplicationWithJob> {
    const job = await this.db.job.findUnique({
      where: { id: input.jobId },
      select: { id: true },
    });

    if (!job) {
      throw namedError('NotFoundError', 'Job not found');
    }

    try {
      return await this.db.jobApplication.create({
        data: {
          userId,
          jobId: input.jobId,
          status: input.status ?? ApplicationStatus.APPLIED,
          ...(input.appliedAt ? { appliedAt: input.appliedAt } : {}),
          notes: input.notes ?? null,
        },
        include: {
          job: true,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw namedError('ConflictError', 'Job application already tracked');
      }
      throw error;
    }
  }

  async list(
    userId: number,
    filters: ApplicationFilters = {}
  ): Promise<ApplicationWithJob[]> {
    const where: Prisma.JobApplicationWhereInput = { userId };

    if (filters.status) {
      where.status = filters.status;
    }

    const search = filters.search?.trim();
    if (search) {
      where.job = {
        OR: [
          { company: { contains: search, mode: 'insensitive' } },
          { position: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    return this.db.jobApplication.findMany({
      where,
      include: {
        job: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async update(
    userId: number,
    id: number,
    input: UpdateApplicationInput
  ): Promise<ApplicationWithJob> {
    const existing = await this.db.jobApplication.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      throw namedError('NotFoundError', 'Application not found');
    }

    const data: Prisma.JobApplicationUpdateInput = {};
    if (input.status !== undefined) data.status = input.status;
    if (input.appliedAt !== undefined) data.appliedAt = input.appliedAt;
    if (input.notes !== undefined) data.notes = input.notes;

    return this.db.jobApplication.update({
      where: { id: existing.id },
      data,
      include: {
        job: true,
      },
    });
  }

  async remove(userId: number, id: number): Promise<{ removed: true }> {
    const existing = await this.db.jobApplication.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      throw namedError('NotFoundError', 'Application not found');
    }

    await this.db.jobApplication.delete({
      where: { id: existing.id },
    });

    return { removed: true };
  }

  async check(
    userId: number,
    jobId: string
  ): Promise<{ tracked: boolean; status: ApplicationStatus | null }> {
    const application = await this.db.jobApplication.findUnique({
      where: {
        userId_jobId: { userId, jobId },
      },
      select: { status: true },
    });

    return {
      tracked: Boolean(application),
      status: application?.status ?? null,
    };
  }
}
