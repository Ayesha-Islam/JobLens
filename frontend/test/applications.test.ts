import { describe, expect, it } from 'vitest';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  formatApplicationDate,
  toDateInputValue,
} from '@/lib/applications';

describe('application status helpers', () => {
  it('has a label for every status', () => {
    for (const status of APPLICATION_STATUS_ORDER) {
      expect(APPLICATION_STATUS_LABELS[status]).toBeTruthy();
    }
  });

  it('formats application dates', () => {
    expect(formatApplicationDate('2026-12-04T12:00:00.000Z')).toContain('2026');
    expect(formatApplicationDate('not-a-date')).toBe('Unknown date');
  });

  it('converts dates for date inputs', () => {
    expect(toDateInputValue('2026-12-04T12:00:00.000Z')).toBe('2026-12-04');
    expect(toDateInputValue('not-a-date')).toBe('');
  });
});
