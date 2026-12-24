/**
 * Shared presentation formatters for API data (dates, sizes, plain text).
 * These helpers only format server values; they never fabricate records.
 */

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }
  // Date-only values are calendar days, not UTC instants. Parsing them with
  // `new Date("2026-09-25")` shifts the day west of UTC.
  const calendarDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = calendarDay
    ? new Date(
        Number(calendarDay[1]),
        Number(calendarDay[2]) - 1,
        Number(calendarDay[3]),
      )
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats an ISO date or datetime as `15 Mar 2026`; blank stays blank. */
export function formatCalendarDate(value?: string | null): string {
  const date = parseDate(value);
  if (!date) {
    return '';
  }
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** Formats an ISO datetime as `15 Mar 2026, 10:30 AM`; blank stays blank. */
export function formatDateTime(value?: string | null): string {
  const date = parseDate(value);
  if (!date) {
    return '';
  }
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const meridiem = hours24 < 12 ? 'AM' : 'PM';
  return `${formatCalendarDate(value)}, ${hours12}:${minutes} ${meridiem}`;
}

/** Strips HTML tags and collapses whitespace for list previews. */
export function plainText(value?: string | null): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Converts `snake_case` tokens into human-readable Title Case labels. */
export function titleCase(value?: string | null): string {
  return String(value ?? '')
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Formats a byte count as B/KB/MB. */
export function formatBytes(bytes?: number | null): string {
  const size = Number(bytes) || 0;
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${Math.round(size / 1024)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Converts an ISO date string to a Date object. */
export function parseIsoDate(value: string | null | undefined): Date {
  if (!value) return new Date();
  const calendarDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (calendarDay) {
    return new Date(
      Number(calendarDay[1]),
      Number(calendarDay[2]) - 1,
      Number(calendarDay[3]),
    );
  }
  return new Date(value);
}

/** Creates a local date key (YYYY-MM-DD) for a Date in the device's timezone. */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns today's date as YYYY-MM-DD in the device's timezone. */
export function todayIso(): string {
  return localDateKey(new Date());
}

/** Adds or subtracts days from a Date, returning a new Date. */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Returns true if the date falls on a weekend (Sat/Sun). */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/** Formats a time string (HH:MM or HH:MM:SS) as HH:MM AM/PM. */
export function formatClock(value: string | null | undefined): string {
  if (!value) return '—';
  const text = String(value).trim();
  if (!text) return '—';
  if (/am|pm/i.test(text)) return text;

  const match = text.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return text;

  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const display = hours % 12 || 12;

  return `${String(display).padStart(2, '0')}:${minutes} ${suffix}`;
}

/** Formats a numeric percentage with optional decimal places. */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return `${Number(num.toFixed(digits))}%`;
}

/** Formats a signed percentage change (e.g., "+5.5%" or "-3.2%"). */
export function formatSignedPercent(value: number): string {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

/** Extracts initials from a name (e.g., "John Doe" → "JD"). */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Formats an ISO date. Without a pattern it returns `YYYY-MM-DD`; with one it
 * supports `EEE`/`EEEE` (weekday), `MMM`/`MMMM` (month), `yyyy`/`yy` (year)
 * and `d`/`dd` (day), e.g. `formatDate('2026-03-15', 'EEE, MMM d')`.
 */
export function formatDate(value: string | null | undefined, pattern?: string): string {
  if (!value) return '';
  const date = parseIsoDate(value);
  if (Number.isNaN(date.getTime())) return '';
  if (!pattern) return localDateKey(date);

  const tokens: Record<string, string> = {
    EEEE: WEEKDAYS_LONG[date.getDay()],
    EEE: WEEKDAYS_SHORT[date.getDay()],
    MMMM: MONTHS_LONG[date.getMonth()],
    MMM: MONTHS_SHORT[date.getMonth()],
    yyyy: String(date.getFullYear()),
    yy: String(date.getFullYear()).slice(-2),
    dd: String(date.getDate()).padStart(2, '0'),
    d: String(date.getDate()),
  };
  return pattern.replace(
    /EEEE|EEE|MMMM|MMM|yyyy|yy|dd|d/g,
    token => tokens[token] ?? token,
  );
}
