import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationStatus } from '@prisma/client';
import { ApplicationController } from '../../src/controllers/application.controller';

function createRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

function createReq(overrides: Record<string, unknown> = {}) {
  return {
    body: {},
    query: {},
    params: {},
    user: { id: 7 },
    ...overrides,
  };
}

describe('ApplicationController', () => {
  let service: any;
  let controller: ApplicationController;
  let res: ReturnType<typeof createRes>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    service = {
      create: vi.fn(),
      list: vi.fn(),
      check: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    };
    controller = new ApplicationController(service);
    res = createRes();
  });

  it('creates an application', async () => {
    const created = { id: 1, status: ApplicationStatus.APPLIED };
    service.create.mockResolvedValue(created);

    await controller.create(
      createReq({ body: { jobId: 'job-1', notes: '  hello  ' } }) as any,
      res as any
    );

    expect(service.create).toHaveBeenCalledWith(7, {
      jobId: 'job-1',
      status: undefined,
      appliedAt: undefined,
      notes: 'hello',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: created });
  });

  it('rejects a missing jobId', async () => {
    await controller.create(createReq() as any, res as any);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid status', async () => {
    await controller.create(
      createReq({ body: { jobId: 'job-1', status: 'INVALID' } }) as any,
      res as any
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('maps service not-found and conflict errors', async () => {
    const notFound = new Error('Job not found');
    notFound.name = 'NotFoundError';
    service.create.mockRejectedValueOnce(notFound);

    await controller.create(createReq({ body: { jobId: 'missing' } }) as any, res as any);
    expect(res.status).toHaveBeenCalledWith(404);

    const conflict = new Error('Job application already tracked');
    conflict.name = 'ConflictError';
    service.create.mockRejectedValueOnce(conflict);

    await controller.create(createReq({ body: { jobId: 'job-1' } }) as any, res as any);
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('lists applications with filters', async () => {
    service.list.mockResolvedValue([]);

    await controller.list(
      createReq({
        query: { status: ApplicationStatus.INTERVIEW, search: ' backend ' },
      }) as any,
      res as any
    );

    expect(service.list).toHaveBeenCalledWith(7, {
      status: ApplicationStatus.INTERVIEW,
      search: 'backend',
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('rejects an invalid list status', async () => {
    await controller.list(createReq({ query: { status: 'INVALID' } }) as any, res as any);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('checks whether a job is tracked', async () => {
    service.check.mockResolvedValue({
      tracked: true,
      status: ApplicationStatus.APPLIED,
    });

    await controller.check(
      createReq({ params: { jobId: 'job-1' } }) as any,
      res as any
    );

    expect(service.check).toHaveBeenCalledWith(7, 'job-1');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('requires at least one editable field on update', async () => {
    await controller.update(
      createReq({ params: { id: '1' }, body: {} }) as any,
      res as any
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('rejects an invalid application id', async () => {
    await controller.update(
      createReq({ params: { id: 'abc' }, body: { status: 'OFFER' } }) as any,
      res as any
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(service.update).not.toHaveBeenCalled();
  });

  it('updates an application', async () => {
    service.update.mockResolvedValue({ id: 1, status: ApplicationStatus.OFFER });

    await controller.update(
      createReq({
        params: { id: '1' },
        body: { status: 'OFFER', notes: ' final round ' },
      }) as any,
      res as any
    );

    expect(service.update).toHaveBeenCalledWith(7, 1, {
      status: ApplicationStatus.OFFER,
      appliedAt: undefined,
      notes: 'final round',
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('removes an application', async () => {
    service.remove.mockResolvedValue({ removed: true });

    await controller.remove(
      createReq({ params: { id: '1' } }) as any,
      res as any
    );

    expect(service.remove).toHaveBeenCalledWith(7, 1);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
