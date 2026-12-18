/**
 * Shared helpers for converting between PostgreSQL DATE / DECIMAL columns
 * and backwards-compatible JSON API primitives ("YYYY-MM-DD" strings and numbers).
 */

export function parseIsoDateToUtcDate(val?: Date | string | null): Date | null {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  const isoDay = trimmed.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) {
    const parsed = new Date(`${isoDay}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) return null;
  return new Date(
    Date.UTC(
      fallback.getUTCFullYear(),
      fallback.getUTCMonth(),
      fallback.getUTCDate(),
    ),
  );
}

export function formatUtcDateToIso(val?: Date | string | null): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val.toISOString().slice(0, 10);
  }
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 10);
}
