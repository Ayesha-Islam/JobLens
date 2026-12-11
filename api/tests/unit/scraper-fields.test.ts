import { describe, expect, it } from 'vitest';
import { extractSalaryFromText } from '../../src/scrapers/job-builder';
import { normalizeJobType } from '../../src/domain/job-type';

describe('normalizeJobType', () => {
  it('normalizes source enum values with underscores', () => {
    expect(normalizeJobType('full_time')).toBe('FULL_TIME');
    expect(normalizeJobType('part_time')).toBe('PART_TIME');
    expect(normalizeJobType('contract')).toBe('CONTRACT');
    expect(normalizeJobType('freelance')).toBe('FREELANCE');
    expect(normalizeJobType('internship')).toBe('INTERNSHIP');
  });

  it('normalizes display values', () => {
    expect(normalizeJobType('Full-time')).toBe('FULL_TIME');
    expect(normalizeJobType('Part time')).toBe('PART_TIME');
  });

  it('returns undefined when there is no signal', () => {
    expect(normalizeJobType('')).toBeUndefined();
    expect(normalizeJobType('Other')).toBeUndefined();
    expect(normalizeJobType(null)).toBeUndefined();
  });
});

describe('extractSalaryFromText', () => {
  it('extracts a structured range', () => {
    expect(
      extractSalaryFromText('Compensation: $180,000 - $240,000 per year')
    ).toBe('$180,000 - $240,000 per year');
  });

  it('extracts hourly pay', () => {
    expect(extractSalaryFromText('Pay rate: $45/hr')).toBe('$45/hr');
  });

  it('ignores lines without salary context', () => {
    expect(extractSalaryFromText('We raised $10M and are hiring.')).toBe('');
  });
});
