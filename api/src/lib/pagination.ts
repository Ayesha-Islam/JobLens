export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const MAX_PAGE = 10_000;

export function parsePagination(
  pageRaw: unknown,
  limitRaw: unknown
): { page: number; limit: number } {
  const pageValue = Math.trunc(Number(pageRaw));
  const limitValue = Math.trunc(Number(limitRaw));

  const page = Number.isFinite(pageValue) && pageValue > 0
    ? Math.min(pageValue, MAX_PAGE)
    : 1;
  const limit = Number.isFinite(limitValue) && limitValue > 0
    ? Math.min(limitValue, MAX_PAGE_SIZE)
    : DEFAULT_PAGE_SIZE;

  return { page, limit };
}
