import { Request, Response } from 'express';
import { ApplicationStatus } from '@prisma/client';
import {
  APPLICATION_STATUSES,
  ApplicationService,
  CreateApplicationInput,
  UpdateApplicationInput,
} from '../services/application.service';

const MAX_NOTES_LENGTH = 10_000;

function invalid(message: string): Error {
  const error = new Error(message);
  error.name = 'ValidationError';
  return error;
}

function parseStatus(value: unknown): ApplicationStatus | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !APPLICATION_STATUSES.includes(value as ApplicationStatus)) {
    throw invalid('Invalid application status');
  }
  return value as ApplicationStatus;
}

function parseDate(value: unknown): Date | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw invalid('Invalid appliedAt date');
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw invalid('Invalid appliedAt date');
  }

  return date;
}

function parseNotes(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw invalid('notes must be a string');
  }

  const notes = value.trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    throw invalid(`notes must be ${MAX_NOTES_LENGTH} characters or fewer`);
  }

  return notes || null;
}

function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw invalid('Invalid application id');
  }
  return id;
}

function handleError(res: Response, error: unknown): Response {
  if (error instanceof Error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, error: error.message });
    }
    if (error.name === 'NotFoundError') {
      return res.status(404).json({ success: false, error: error.message });
    }
    if (error.name === 'ConflictError') {
      return res.status(409).json({ success: false, error: error.message });
    }
  }

  console.error('Application Error:', error);
  return res.status(500).json({ success: false, error: 'Internal server error' });
}

export class ApplicationController {
  constructor(private applicationService: ApplicationService) {}

  async create(req: Request, res: Response) {
    try {
      const body = req.body ?? {};
      const { jobId } = body;
      if (!jobId || typeof jobId !== 'string') {
        return res.status(400).json({ success: false, error: 'jobId is required' });
      }

      const input: CreateApplicationInput = {
        jobId,
        status: parseStatus(body.status),
        appliedAt: parseDate(body.appliedAt),
        notes: parseNotes(body.notes),
      };

      const application = await this.applicationService.create(req.user!.id, input);
      return res.status(201).json({ success: true, data: application });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async list(req: Request, res: Response) {
    try {
      const status = parseStatus(req.query.status);
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

      const applications = await this.applicationService.list(req.user!.id, {
        status,
        search,
      });

      return res.status(200).json({ success: true, data: applications });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async check(req: Request, res: Response) {
    try {
      const result = await this.applicationService.check(
        req.user!.id,
        req.params.jobId
      );
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async update(req: Request, res: Response) {
    try {
      const id = parseId(req.params.id);
      const body = req.body ?? {};

      const input: UpdateApplicationInput = {
        status: parseStatus(body.status),
        appliedAt: parseDate(body.appliedAt),
        notes: parseNotes(body.notes),
      };

      if (
        input.status === undefined &&
        input.appliedAt === undefined &&
        input.notes === undefined
      ) {
        return res.status(400).json({
          success: false,
          error: 'No editable fields provided',
        });
      }

      const application = await this.applicationService.update(
        req.user!.id,
        id,
        input
      );
      return res.status(200).json({ success: true, data: application });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async remove(req: Request, res: Response) {
    try {
      const id = parseId(req.params.id);
      const result = await this.applicationService.remove(req.user!.id, id);
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return handleError(res, error);
    }
  }
}
