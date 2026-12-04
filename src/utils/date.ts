/**
 * Timezone-safe date utilities for Ateliê Sagrado ERP.
 * Prevents UTC-3 / browser timezone drift on YYYY-MM-DD strings and
 * prevents month-overflow on end-of-month installment calculations (e.g. Jan 31 -> Feb 28).
 */

/**
 * Extracts a YYYY-MM-DD prefix from an ISO timestamp or date string.
 */
export function toDateIsoPrefix(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];

  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  return '';
}

/**
 * Returns today's date as YYYY-MM-DD in the local timezone.
 */
export function getTodayLocalIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns current month as YYYY-MM in the local timezone.
 */
export function getCurrentMonthLocalIso(now: Date = new Date()): string {
  return getTodayLocalIso(now).slice(0, 7);
}

/**
 * Formats a Date object as YYYY-MM-DD using its local calendar fields.
 */
export function formatLocalIso(date: Date): string {
  return getTodayLocalIso(date);
}

/**
 * Parses a YYYY-MM-DD, DD/MM/YYYY, or ISO string into a local Date anchored at 12:00:00
 * to eliminate DST/UTC midnight boundary shifts.
 */
export function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const iso = toDateIsoPrefix(dateStr);
  if (!iso) {
    const parsed = new Date(dateStr);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (isNaN(dt.getTime())) return null;
  return dt;
}

/**
 * Formats a date string safely in pt-BR (DD/MM/YYYY) without timezone off-by-one shifts.
 */
export function formatDateBR(dateStr?: string | null, fallback: string = '-'): string {
  if (!dateStr) return fallback;
  const dt = parseLocalDate(dateStr);
  if (!dt) return fallback;
  const day = String(dt.getDate()).padStart(2, '0');
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const year = dt.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Returns the number of days in a given 1-indexed month.
 */
export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

/**
 * Adds `monthsToAdd` calendar months to a YYYY-MM-DD date string,
 * clamping the day of month to the target month's length (e.g., 2026-01-31 + 1 month -> 2026-02-28).
 */
export function addMonthsClamped(dateStr: string | undefined | null, monthsToAdd: number): string {
  const iso = toDateIsoPrefix(dateStr) || getTodayLocalIso();
  const [rawY, rawM, rawD] = iso.split('-').map(Number);
  const totalMonths = (rawY * 12) + (rawM - 1) + Math.trunc(monthsToAdd);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12; // 0..11
  const maxDay = getDaysInMonth(targetYear, targetMonthIndex + 1);
  const clampedDay = Math.min(rawD || 1, maxDay);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/**
 * Adds `daysToAdd` calendar days to a YYYY-MM-DD date string safely.
 */
export function addDaysLocal(dateStr: string | undefined | null, daysToAdd: number): string {
  const base = parseLocalDate(dateStr) || parseLocalDate(getTodayLocalIso())!;
  const result = new Date(base.getFullYear(), base.getMonth(), base.getDate() + Math.trunc(daysToAdd), 12, 0, 0, 0);
  return formatLocalIso(result);
}

/**
 * Checks whether a YYYY-MM-DD due date is strictly before the reference date (today by default).
 */
export function isDateOverdue(dueDateStr?: string | null, referenceDateStr: string = getTodayLocalIso()): boolean {
  const dueIso = toDateIsoPrefix(dueDateStr);
  const refIso = toDateIsoPrefix(referenceDateStr) || getTodayLocalIso();
  if (!dueIso) return false;
  return dueIso < refIso;
}
