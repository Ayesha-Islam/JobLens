import { describe, expect, it } from 'vitest';
import { DEFAULT_PAGE_SIZE, MAX_PAGE, MAX_PAGE_SIZE, parsePagination } from '../../src/lib/pagination';

describe('parsePagination', () => {
  it('uses defaults when values are missing or invalid', () => {
    expect(parsePagination(undefined, undefined)).toEqual({
      page: 1,
      limit: DEFAULT_PAGE_SIZE,
    });
    expect(parsePagination('abc', 'NaN')).toEqual({
      page: 1,
      limit: DEFAULT_PAGE_SIZE,
    });
  });

  it('normalizes page and limit to positive integers', () => {
    expect(parsePagination('-2', '0')).toEqual({
      page: 1,
      limit: DEFAULT_PAGE_SIZE,
    });
    expect(parsePagination('3.9', '12.8')).toEqual({
      page: 3,
      limit: 12,
    });
  });

  it('caps limit at the maximum page size', () => {
    expect(parsePagination('1', '100000')).toEqual({
      page: 1,
      limit: MAX_PAGE_SIZE,
    });
  });

  it('caps page at the maximum page number', () => {
    expect(parsePagination('1000000000', '20')).toEqual({
      page: MAX_PAGE,
      limit: 20,
    });
  });
});
