export const PAGE_SIZE = 10;

/** `?q=` from the URL: first value only, trimmed and capped. */
export function parseQuery(value: string | string[] | undefined) {
  return (typeof value === "string" ? value : "").trim().slice(0, 100);
}

/** Whitelists `?page=`: junk or out-of-range falls back to a valid page instead of an empty list. */
export function paginate(rawPage: string | string[] | undefined, total: number, size = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(total / size));
  const raw = Number(rawPage);
  const page = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), pageCount) : 1;
  return { page, pageCount, skip: (page - 1) * size, take: size };
}
