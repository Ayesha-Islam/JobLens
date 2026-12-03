import { describe, expect, it } from 'vitest';
import { safeHttpUrl } from '@/lib/url';

describe('safeHttpUrl', () => {
  it('rejects executable and local schemes', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHttpUrl('file:///etc/passwd')).toBeNull();
  });

  it('accepts http and https URLs', () => {
    expect(safeHttpUrl('https://example.com/jobs/1')).toBe(
      'https://example.com/jobs/1'
    );
  });
});
