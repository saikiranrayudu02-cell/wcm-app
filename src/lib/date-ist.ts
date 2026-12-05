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

export function formatDateIST(input: Date | string): string {
  if (typeof input === "string") {
    const dateOnlyMatch = input.trim().match(/^(\d{4}-\d{2}-\d{2})$/);
    if (dateOnlyMatch) {
      return dateOnlyMatch[1];
    }
  }
  const d = input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) {
    return "";
  }
  return IST_DATE_FORMATTER.format(d);
}

export function parseAuthoritativeDateIST(
  input: Date | string | null | undefined
): { date: Date; dateStr: string } | null {
  if (!input) return null;

  if (typeof input === "string") {
    const trimmed = input.trim();
    const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
      const dateStr = `${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}`;
      const d = new Date(`${dateStr}T00:00:00+05:30`);
      if (!isNaN(d.getTime())) {
        return { date: d, dateStr };
      }
    }
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const dateStr = IST_DATE_FORMATTER.format(parsed);
      return {
        date: new Date(`${dateStr}T00:00:00+05:30`),
        dateStr,
      };
    }
    return null;
  }

  if (input instanceof Date && !isNaN(input.getTime())) {
    const dateStr = IST_DATE_FORMATTER.format(input);
    return {
      date: new Date(`${dateStr}T00:00:00+05:30`),
      dateStr,
    };
  }

  return null;
}
