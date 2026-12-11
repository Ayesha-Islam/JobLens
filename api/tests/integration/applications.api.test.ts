import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContainer } from '../helpers/create-test-container';
import { createTestApp } from '../helpers/create-test-app';
import { env } from '../../src/config';

vi.mock('../../src/lib/prisma', () => {
  const db = {
    user: {
      findUnique: vi.fn(async () => ({ tokenVersion: 0 })),
    },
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

  return { db };
});

import { db } from '../../src/lib/prisma';

const mockedDb = db as any;

function createToken(userId = 7) {
  return jwt.sign({ id: userId, email: 'applications@example.com' }, env.JWT_SECRET);
}

function application(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    userId: 7,
    jobId: 'job-1',
    status: 'APPLIED',
    appliedAt: '2026-12-01T00:00:00.000Z',
    notes: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    job: {
      id: 'job-1',
      position: 'Backend Engineer',
      company: 'Acme',
    },
    ...overrides,
  };
}

describe('Applications API', () => {
  const container = createTestContainer();
  const app = createTestApp(container);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/v1/applications creates an application', async () => {
    const token = createToken();
    const created = application();

    mockedDb.job.findUnique.mockResolvedValue({ id: 'job-1' });
    mockedDb.jobApplication.create.mockResolvedValue(created);

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ jobId: 'job-1', notes: 'hello' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ success: true, data: created });
    expect(mockedDb.jobApplication.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 7,
          jobId: 'job-1',
          notes: 'hello',
        }),
      })
    );
  });

  it('POST /api/v1/applications returns 409 for a duplicate application', async () => {
    const token = createToken();
    mockedDb.job.findUnique.mockResolvedValue({ id: 'job-1' });
    mockedDb.jobApplication.create.mockRejectedValue({ code: 'P2002' });

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ jobId: 'job-1' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      success: false,
      error: 'Job application already tracked',
    });
  });

  it('POST /api/v1/applications returns 404 for a missing job', async () => {
    const token = createToken();
    mockedDb.job.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ jobId: 'missing' });

    expect(res.status).toBe(404);
    expect(mockedDb.jobApplication.create).not.toHaveBeenCalled();
  });

  it('GET /api/v1/applications lists only the user applications', async () => {
    const token = createToken();
    const rows = [application()];
    mockedDb.jobApplication.findMany.mockResolvedValue(rows);

    const res = await request(app)
      .get('/api/v1/applications?status=INTERVIEW&search=backend')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: rows });
    expect(mockedDb.jobApplication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 7,
          status: 'INTERVIEW',
        }),
      })
    );
  });

  it('GET /api/v1/applications/check/:jobId returns tracked state', async () => {
    const token = createToken();
    mockedDb.jobApplication.findUnique.mockResolvedValue({ status: 'INTERVIEW' });

    const res = await request(app)
      .get('/api/v1/applications/check/job-1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { tracked: true, status: 'INTERVIEW' },
    });
  });

  it('PATCH /api/v1/applications/:id returns 404 for another user record', async () => {
    const token = createToken(8);
    mockedDb.jobApplication.findFirst.mockResolvedValue(null);

    const res = await request(app)
      .patch('/api/v1/applications/1')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'OFFER' });

    expect(res.status).toBe(404);
    expect(mockedDb.jobApplication.update).not.toHaveBeenCalled();
  });

  it('PATCH /api/v1/applications/:id updates an owned application', async () => {
    const token = createToken();
    const updated = application({ status: 'OFFER' });
    mockedDb.jobApplication.findFirst.mockResolvedValue({ id: 1 });
    mockedDb.jobApplication.update.mockResolvedValue(updated);

    const res = await request(app)
      .patch('/api/v1/applications/1')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'OFFER', notes: 'final round' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: updated });
    expect(mockedDb.jobApplication.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: expect.objectContaining({ status: 'OFFER', notes: 'final round' }),
      })
    );
  });

  it('DELETE /api/v1/applications/:id deletes an owned application', async () => {
    const token = createToken();
    mockedDb.jobApplication.findFirst.mockResolvedValue({ id: 1 });
    mockedDb.jobApplication.delete.mockResolvedValue({ id: 1 });

    const res = await request(app)
      .delete('/api/v1/applications/1')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { removed: true } });
  });

  it('returns 401 when Authorization header is missing', async () => {
    const postRes = await request(app).post('/api/v1/applications').send({ jobId: 'job-1' });
    const getRes = await request(app).get('/api/v1/applications');
    const patchRes = await request(app).patch('/api/v1/applications/1').send({ status: 'OFFER' });
    const deleteRes = await request(app).delete('/api/v1/applications/1');

    expect(postRes.status).toBe(401);
    expect(getRes.status).toBe(401);
    expect(patchRes.status).toBe(401);
    expect(deleteRes.status).toBe(401);
  });
});
