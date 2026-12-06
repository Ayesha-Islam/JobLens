import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { ApplicationService } from '../../src/services/application.service';

function createDbMock() {
  return {
    job: {
      findUnique: vi.fn(),
    },
    jobApplication: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
}

function application(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    userId: 7,
    jobId: 'job-1',
    status: ApplicationStatus.APPLIED,
    appliedAt: new Date('2026-12-01T00:00:00.000Z'),
    notes: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    job: { id: 'job-1', position: 'Backend Engineer', company: 'Acme' },
    ...overrides,
  };
}

describe('ApplicationService', () => {
  let db: ReturnType<typeof createDbMock>;
  let service: ApplicationService;

  beforeEach(() => {
    db = createDbMock();
    service = new ApplicationService(db as any);
  });

  it('creates an application for an existing job', async () => {
    const created = application();
    db.job.findUnique.mockResolvedValue({ id: 'job-1' });
    db.jobApplication.create.mockResolvedValue(created);

    await expect(service.create(7, { jobId: 'job-1' })).resolves.toEqual(created);

    expect(db.jobApplication.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 7,
          jobId: 'job-1',
          status: ApplicationStatus.APPLIED,
        }),
      })
    );
  });

  it('throws NotFoundError when the job is missing', async () => {
    db.job.findUnique.mockResolvedValue(null);

    await expect(service.create(7, { jobId: 'missing' })).rejects.toMatchObject({
      name: 'NotFoundError',
      message: 'Job not found',
    });
    expect(db.jobApplication.create).not.toHaveBeenCalled();
  });

  it('throws ConflictError for a duplicate application', async () => {
    db.job.findUnique.mockResolvedValue({ id: 'job-1' });
    db.jobApplication.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      })
    );

    await expect(service.create(7, { jobId: 'job-1' })).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'Job application already tracked',
    });
  });

  it('lists applications for the user with status and search filters', async () => {
    const rows = [application()];
    db.jobApplication.findMany.mockResolvedValue(rows);

    await expect(
      service.list(7, { status: ApplicationStatus.INTERVIEW, search: 'engineer' })
    ).resolves.toEqual(rows);

    expect(db.jobApplication.findMany).toHaveBeenCalledWith({
      where: {
        userId: 7,
        status: ApplicationStatus.INTERVIEW,
        job: {
          OR: [
            { company: { contains: 'engineer', mode: 'insensitive' } },
            { position: { contains: 'engineer', mode: 'insensitive' } },
          ],
        },
      },
      include: { job: true },
      orderBy: { updatedAt: 'desc' },
    });
  });

  it('updates only an application owned by the user', async () => {
    const updated = application({ status: ApplicationStatus.OFFER });
    db.jobApplication.findFirst.mockResolvedValue({ id: 1 });
    db.jobApplication.update.mockResolvedValue(updated);

    await expect(
      service.update(7, 1, { status: ApplicationStatus.OFFER })
    ).resolves.toEqual(updated);

    expect(db.jobApplication.findFirst).toHaveBeenCalledWith({
      where: { id: 1, userId: 7 },
      select: { id: true },
    });
    expect(db.jobApplication.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: { status: ApplicationStatus.OFFER },
      })
    );
  });

  it('returns NotFoundError when updating another user record', async () => {
    db.jobApplication.findFirst.mockResolvedValue(null);

    await expect(
      service.update(8, 1, { status: ApplicationStatus.REJECTED })
    ).rejects.toMatchObject({ name: 'NotFoundError' });
    expect(db.jobApplication.update).not.toHaveBeenCalled();
  });

  it('removes only an application owned by the user', async () => {
    db.jobApplication.findFirst.mockResolvedValue({ id: 1 });
    db.jobApplication.delete.mockResolvedValue({ id: 1 });

    await expect(service.remove(7, 1)).resolves.toEqual({ removed: true });
    expect(db.jobApplication.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('returns NotFoundError when removing another user record', async () => {
    db.jobApplication.findFirst.mockResolvedValue(null);

    await expect(service.remove(8, 1)).rejects.toMatchObject({
      name: 'NotFoundError',
    });
    expect(db.jobApplication.delete).not.toHaveBeenCalled();
  });

  it('checks whether a job is tracked', async () => {
    db.jobApplication.findUnique
      .mockResolvedValueOnce({ status: ApplicationStatus.INTERVIEW })
      .mockResolvedValueOnce(null);

    await expect(service.check(7, 'job-1')).resolves.toEqual({
      tracked: true,
      status: ApplicationStatus.INTERVIEW,
    });
    await expect(service.check(7, 'job-2')).resolves.toEqual({
      tracked: false,
      status: null,
    });
  });
});
