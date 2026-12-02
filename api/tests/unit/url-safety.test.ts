import { describe, expect, it } from 'vitest';
import { isSafeJobUrl, isSafeOutboundUrl } from '../../src/lib/url-safety';

describe('isSafeJobUrl', () => {
  it('accepts http and https URLs', () => {
    expect(isSafeJobUrl('https://example.com/jobs/1')).toBe(true);
    expect(isSafeJobUrl('http://example.com/jobs/1')).toBe(true);
  });

  it('rejects executable and local schemes', () => {
    expect(isSafeJobUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeJobUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeJobUrl('file:///etc/passwd')).toBe(false);
  });

  it('rejects URLs with embedded credentials', () => {
    expect(isSafeJobUrl('https://user:pass@example.com/job')).toBe(false);
  });

  it('rejects malformed input', () => {
    expect(isSafeJobUrl('not-a-url')).toBe(false);
    expect(isSafeJobUrl('')).toBe(false);
  });
});

describe('isSafeOutboundUrl', () => {
  it('accepts public hosts', () => {
    expect(isSafeOutboundUrl('https://example.com/jobs/1')).toBe(true);
  });

  it('rejects loopback, link-local, and private addresses', () => {
    expect(isSafeOutboundUrl('http://localhost:3001/')).toBe(false);
    expect(isSafeOutboundUrl('http://127.0.0.1/')).toBe(false);
    expect(isSafeOutboundUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafeOutboundUrl('http://10.0.0.5/')).toBe(false);
    expect(isSafeOutboundUrl('http://192.168.1.10/')).toBe(false);
    expect(isSafeOutboundUrl('http://172.16.0.1/')).toBe(false);
  });

  it('rejects internal-only hostnames', () => {
    expect(isSafeOutboundUrl('http://service.internal/')).toBe(false);
    expect(isSafeOutboundUrl('http://printer.local/')).toBe(false);
    expect(isSafeOutboundUrl('http://[::1]/')).toBe(false);
  });
});
