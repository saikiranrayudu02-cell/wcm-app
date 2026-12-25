/**
 * Authoritative Asia/Kolkata (IST) date-only helpers.
 * Prevents UTC conversion from shifting scheduled meeting dates by +/- 1 day.
 */

const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function validCalendarDay(day: string): boolean {
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day + "T");
}

export function formatDateIST(input: Date | string): string {
  if (typeof input === "string") {
    input = input.trim();
    const day = input.match(/^(\d{4}-\d{2}-\d{2})(?:$|[Tt\s])/)?.[1];
    if (day && !validCalendarDay(day)) return "";
    if (day === input) return day;
  }
  const date = input instanceof Date ? input : new Date(input);
  return Number.isFinite(date.getTime()) ? IST_DATE_FORMATTER.format(date) : "";
}

export function parseAuthoritativeDateIST(
  input: Date | string | null | undefined
): { date: Date; dateStr: string } | null {
  if (!input) return null;
  const dateStr = formatDateIST(input);
  if (!dateStr) return null;
  const date = new Date(dateStr + "T00:00:00+05:30");
  return Number.isFinite(date.getTime()) ? { date, dateStr } : null;
}
