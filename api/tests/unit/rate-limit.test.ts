import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRateLimit } from '../../src/middleware/rate-limit';
import { parseTrustProxy } from '../../src/config';

function createRequest(ip = '203.0.113.10') {
  return { ip, socket: {} } as any;
}

function createResponse() {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null,
  };

  res.setHeader = (key: string, value: string) => {
    res.headers[key] = value;
  };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body: unknown) => {
    res.body = body;
    return res;
  };

  return res;
}

describe('createRateLimit', () => {
  const original = process.env.RATE_LIMIT_DISABLED;

  afterEach(() => {
    if (original === undefined) delete process.env.RATE_LIMIT_DISABLED;
    else process.env.RATE_LIMIT_DISABLED = original;
    vi.restoreAllMocks();
  });

  it('allows requests up to the limit and rejects the next one', () => {
    process.env.RATE_LIMIT_DISABLED = 'false';
    const limiter = createRateLimit({
      name: `test-${Date.now()}`,
      windowMs: 60_000,
      max: 2,
      message: 'Too many requests',
    });

    const req = createRequest();
    const next = vi.fn();

    const first = createResponse();
    limiter(req, first, next);
    expect(first.statusCode).toBe(200);
    expect(next).toHaveBeenCalledTimes(1);

    const second = createResponse();
    limiter(req, second, next);
    expect(second.statusCode).toBe(200);
    expect(next).toHaveBeenCalledTimes(2);

    const third = createResponse();
    limiter(req, third, next);
    expect(third.statusCode).toBe(429);
    expect(third.body).toEqual({ success: false, error: 'Too many requests' });
    expect(third.headers['Retry-After']).toBeDefined();
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('does not trust forwarded headers unless configured', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy('')).toBe(false);
    expect(parseTrustProxy('false')).toBe(false);
  });

  it('accepts explicit trust-proxy configurations', () => {
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('loopback')).toBe('loopback');
    expect(parseTrustProxy('loopback, 10.0.0.1')).toEqual([
      'loopback',
      '10.0.0.1',
    ]);
  });

  it('skips counting when RATE_LIMIT_DISABLED is true', () => {
    process.env.RATE_LIMIT_DISABLED = 'true';
    const limiter = createRateLimit({
      name: `disabled-${Date.now()}`,
      windowMs: 60_000,
      max: 0,
    });

    const req = createRequest();
    const next = vi.fn();
    const res = createResponse();

    limiter(req, res, next);

    expect(res.statusCode).toBe(200);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
