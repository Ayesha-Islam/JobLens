import { NextFunction, Request, Response } from 'express';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export interface RateLimitOptions {
  name: string;
  windowMs: number;
  max: number;
  message?: string;
}

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function pruneExpired(now: number): void {
  if (buckets.size < 10_000) return;

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function createRateLimit(options: RateLimitOptions) {
  return function rateLimit(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    if (process.env.RATE_LIMIT_DISABLED === 'true') {
      next();
      return;
    }

    const now = Date.now();
    pruneExpired(now);

    const key = `${options.name}:${clientKey(req)}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, options.max - bucket.count);
    res.setHeader('RateLimit-Limit', String(options.max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > options.max) {
      res.setHeader(
        'Retry-After',
        String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)))
      );
      res.status(429).json({
        success: false,
        error: options.message ?? 'Too many requests',
      });
      return;
    }

    next();
  };
}

export const globalLimiter = createRateLimit({
  name: 'global',
  windowMs: 15 * 60 * 1000,
  max: 300,
});

export const loginLimiter = createRateLimit({
  name: 'auth-login',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please try again later.',
});

export const registerLimiter = createRateLimit({
  name: 'auth-register',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many registration attempts. Please try again later.',
});

export const forgotPasswordLimiter = createRateLimit({
  name: 'auth-forgot-password',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many password reset requests. Please try again later.',
});

export const exchangeTicketLimiter = createRateLimit({
  name: 'auth-exchange-ticket',
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again later.',
});
