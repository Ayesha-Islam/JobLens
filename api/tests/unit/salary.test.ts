import { describe, expect, it } from 'vitest';
import { parseSalary } from '../../src/lib/salary';

describe('parseSalary', () => {
  it('parses a USD annual range with K suffixes', () => {
    expect(parseSalary('$90K - $140K')).toEqual({
      min: 90000,
      max: 140000,
      currency: 'USD',
      period: 'YEAR',
    });
  });

  it('parses comma-separated values without a currency', () => {
    expect(parseSalary('50,000 - 70,000')).toEqual({
      min: 50000,
      max: 70000,
      currency: 'UNKNOWN',
      period: 'YEAR',
    });
  });

  it('parses comma groups with decimals', () => {
    expect(parseSalary('$200,946.75 - $255,721.90')).toEqual({
      min: 200947,
      max: 255722,
      currency: 'USD',
      period: 'YEAR',
    });
  });

  it('normalizes a decimal comma before a K suffix', () => {
    expect(parseSalary('$35,3k- $52k')).toEqual({
      min: 35300,
      max: 52000,
      currency: 'USD',
      period: 'YEAR',
    });
  });

  it('parses hourly rates', () => {
    expect(parseSalary('$3/hr')).toEqual({
      min: 3,
      max: undefined,
      currency: 'USD',
      period: 'HOUR',
    });
  });

  it('parses non-USD currencies and millions', () => {
    expect(parseSalary('₹2M - ₹3.5M INR')).toEqual({
      min: 2000000,
      max: 3500000,
      currency: 'INR',
      period: 'YEAR',
    });
  });

  it('swaps reversed ranges', () => {
    expect(parseSalary('$120K - $90K')).toMatchObject({
      min: 90000,
      max: 120000,
    });
  });

  it('returns unknown fields when there are no numbers', () => {
    expect(parseSalary('Competitive')).toEqual({
      currency: 'UNKNOWN',
      period: 'UNKNOWN',
    });
    expect(parseSalary(null)).toEqual({
      currency: 'UNKNOWN',
      period: 'UNKNOWN',
    });
  });
});
