import {
  addDays,
  formatDate,
  isWeekend,
  localDateKey,
  parseIsoDate,
  todayIso,
} from '@/shared/format';
import type {Holiday, LeaveRequest, ParentAttendanceRecord} from './types';

export type BadgeTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'info';

/**
 * Canonical student attendance statuses used by the calendar, history and
 * summary. Backend values can vary in casing/spacing so everything is
 * normalised through `normalizeAttendanceStatus`.
 */
export type AttendanceStatus = 'Present' | 'Absent' | 'Half Day' | 'Leave';

export function normalizeAttendanceStatus(status: unknown): AttendanceStatus | null {
  const value = String(status ?? '').trim().toLowerCase();
  if (value === 'present') return 'Present';
  if (value === 'absent') return 'Absent';
  if (value === 'half day' || value === 'half_day' || value === 'halfday') return 'Half Day';
  if (value === 'leave' || value === 'on_leave' || value === 'on leave') return 'Leave';
  return null;
}

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  Present: 'Present',
  Absent: 'Absent',
  'Half Day': 'Half Day',
  Leave: 'Leave',
  Holiday: 'Holiday',
  Future: 'Future',
  Weekend: 'Weekend',
  'Not Marked': 'Not Marked',
  Unmarked: 'Unmarked',
  'On leave': 'On Leave',
  'Half day': 'Half Day',
};

export const ATTENDANCE_STATUS_TONES: Record<string, BadgeTone> = {
  Present: 'success',
  Absent: 'danger',
  'Half Day': 'info',
  Leave: 'warning',
  Holiday: 'neutral',
  Future: 'neutral',
  Weekend: 'neutral',
  'Not Marked': 'neutral',
  Unmarked: 'neutral',
  'On leave': 'warning',
  'Half day': 'info',
};

export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  unmarked: 'Unmarked',
  submitted: 'Submitted',
  locked: 'Locked',
};

export const WORKFLOW_STATUS_TONES: Record<string, BadgeTone> = {
  draft: 'primary',
  unmarked: 'warning',
  submitted: 'success',
  locked: 'danger',
};

/** Editable workflows mirror the backend: only drafts can still be changed. */
export function isEditableWorkflow(status: string | null | undefined): boolean {
  return status === 'draft' || status === 'unmarked';
}

/**
 * Month bounds for a `YYYY-MM` selector, clamped to today so the backend never
 * receives a future `date_to` (which it rejects with 422).
 */
export function monthBounds(monthIso: string): {dateFrom: string; dateTo: string} {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthIso || ''));
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    const today = todayIso();
    return {dateFrom: today, dateTo: today};
  }
  const key = `${year}-${String(month).padStart(2, '0')}`;
  const lastDay = new Date(year, month, 0).getDate();
  const dateTo = `${key}-${String(lastDay).padStart(2, '0')}`;
  const today = todayIso();
  return {dateFrom: `${key}-01`, dateTo: dateTo > today ? today : dateTo};
}

/** Oldest-to-newest month options for the teacher month selector. */
export function previousMonths(
  monthIso: string,
  count = 6,
): {key: string; label: string}[] {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthIso || ''));
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;
  const months: {key: string; label: string}[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const cursor = new Date(year, month - 1 - index, 1);
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    months.push({key, label: formatDate(`${key}-01`, 'MMM yyyy')});
  }
  return months;
}

/** Month options for a given `YYYY-MM`, current + previous 12 months. */
export function generateMonthOptions(baseMonth?: string): {key: string; label: string}[] {
  const base = baseMonth && /^\d{4}-\d{2}$/.test(baseMonth)
    ? `${baseMonth}-01`
    : todayIso();
  return previousMonths(base.slice(0, 7), 13);
}

/** Month options spanning an academic year (inclusive), capped at 24 months. */
export function generateAcademicYearMonthOptions(
  yearStart: string | null,
  yearEnd: string | null,
): {key: string; label: string}[] {
  if (!yearStart || !yearEnd) return [];
  const start = parseIsoDate(yearStart);
  const end = parseIsoDate(yearEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];

  const options: {key: string; label: string}[] = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= last && options.length < 24) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    options.push({key, label: formatDate(`${key}-01`, 'MMMM yyyy')});
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return options;
}

/** Builds a calendar grid (whole weeks) for a month. */
export function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const days: Date[] = [];

  let cursor = addDays(first, -first.getDay());
  while (cursor <= last) {
    days.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }

  while (days.length % 7 !== 0) {
    days.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }

  return days;
}

export type CalendarDayStatus =
  | 'Present'
  | 'Absent'
  | 'Half Day'
  | 'Leave'
  | 'Holiday'
  | 'Future'
  | 'Weekend'
  | 'Not Marked';

export function getCalendarDayStatus(
  dateKey: string,
  attendanceByDate: Map<string, {status: string}>,
  leaveMap: Map<string, unknown>,
  holidayMap: Map<string, unknown>,
  todayKey: string,
): CalendarDayStatus {
  if (holidayMap.has(dateKey)) return 'Holiday';

  const date = parseIsoDate(dateKey);
  const weekend = isWeekend(date);
  const future = dateKey > todayKey;

  // Approved leave on a school day is presented as Leave even when the
  // register also has a mark for that day (matches the web history rows).
  if (leaveMap.has(dateKey) && !weekend) return 'Leave';

  const attendance = attendanceByDate.get(dateKey);
  if (attendance) {
    const status = normalizeAttendanceStatus(attendance.status);
    // An absent row for a non-school day or a future date is never shown as
    // an absence (the register should not have one, but guard defensively).
    if (status && !(status === 'Absent' && (weekend || future))) {
      return status;
    }
  }

  if (future) return 'Future';
  if (weekend) return 'Weekend';

  return 'Not Marked';
}

/**
 * Builds a date-keyed map covering every day of each holiday, including ranges
 * (`start_date`/`end_date`), `holiday_date` (backend `HolidayRead`) and `date`.
 */
export function buildHolidayMap(holidays: Holiday[] | unknown[]): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const raw of (holidays || []) as Array<Record<string, unknown>>) {
    if (!raw) continue;
    const start = raw.start_date ?? raw.holiday_date ?? raw.date;
    if (!start || typeof start !== 'string') continue;
    const end = (raw.end_date as string) || start;
    let cursor = parseIsoDate(start);
    const last = parseIsoDate(end);
    if (Number.isNaN(cursor.getTime()) || Number.isNaN(last.getTime())) continue;
    while (cursor <= last) {
      map.set(localDateKey(cursor), raw);
      cursor = addDays(cursor, 1);
    }
  }
  return map;
}

/** Builds a date-keyed map covering every day of each leave (from_date→to_date). */
export function buildLeaveMap(leaves: LeaveRequest[] | unknown[]): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const raw of (leaves || []) as Array<Record<string, unknown>>) {
    if (!raw) continue;
    const from = raw.from_date ?? raw.date_from;
    if (!from || typeof from !== 'string') continue;
    const to = (raw.to_date as string) ?? (raw.date_to as string) ?? from;
    let cursor = parseIsoDate(from);
    const last = parseIsoDate(to);
    if (Number.isNaN(cursor.getTime()) || Number.isNaN(last.getTime())) continue;
    while (cursor <= last) {
      map.set(localDateKey(cursor), raw);
      cursor = addDays(cursor, 1);
    }
  }
  return map;
}

/** Parses `YYYY-MM` into `{year, monthIndex}` (month is 0-based). */
export function parseMonthKey(key: string): {year: number; monthIndex: number} | null {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return null;
  return {year, monthIndex: month - 1};
}

/** Builds a `YYYY-MM` key from a year and a 0-based month index. */
export function monthKeyOf(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

/** Presentation-only attendance band (not an academic grade). */
export function attendanceBand(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  if (value >= 95) return 'A+';
  if (value >= 90) return 'A';
  if (value >= 85) return 'A-';
  if (value >= 80) return 'B+';
  if (value >= 75) return 'B';
  if (value >= 70) return 'C';
  return 'D';
}

export interface ParentHistoryRow {
  id: string;
  date: string;
  day: string;
  status: AttendanceStatus;
  remarks: string | null;
}

/**
 * Builds the parent-facing day-by-day history from register rows, approved
 * leave and holidays. Matches the web rules: approved leave on a working day
 * wins over the register, absences on non-working/future days are ignored, and
 * rows are newest-first.
 */
export function buildParentHistoryRows(params: {
  records: ParentAttendanceRecord[];
  leaveMap: Map<string, unknown>;
  holidayMap: Map<string, unknown>;
  yearStart: string | null;
  yearEnd: string | null;
  todayKey: string;
}): ParentHistoryRow[] {
  const {records, leaveMap, holidayMap, yearStart, yearEnd, todayKey} = params;
  const attendanceByDate = new Map<string, ParentAttendanceRecord>();
  for (const row of records) {
    if (!row?.date) continue;
    if (!attendanceByDate.has(row.date)) {
      attendanceByDate.set(row.date, row);
    }
  }

  const dates = new Set<string>([
    ...attendanceByDate.keys(),
    ...leaveMap.keys(),
  ]);
  const rows: ParentHistoryRow[] = [];

  for (const key of dates) {
    if (yearStart && key < yearStart) continue;
    if (yearEnd && key > yearEnd) continue;

    const attendance = attendanceByDate.get(key);
    const leave = leaveMap.get(key) as Partial<LeaveRequest> | undefined;
    const date = parseIsoDate(key);
    if (Number.isNaN(date.getTime())) continue;

    const working = !holidayMap.has(key) && !isWeekend(date);
    const status =
      leave && working
        ? 'Leave'
        : normalizeAttendanceStatus(attendance?.status);

    if (!status) continue;
    if (status === 'Absent' && (!working || key > todayKey)) continue;

    rows.push({
      id:
        status === 'Leave' && leave
          ? `leave-${leave.leave_id ?? 'leave'}-${key}`
          : `attendance-${attendance?.attendance_id ?? 'row'}-${key}`,
      date: key,
      day: formatDate(key, 'EEE'),
      status,
      remarks: leave?.reason ?? null,
    });
  }

  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export interface StatusCounts {
  present: number;
  absent: number;
  halfDays: number;
  leaveDays: number;
}

export function countStatuses(
  rows: {status: string; date?: string}[],
  leaveMap: Map<string, unknown>,
  dateOf?: (row: {status: string; date?: string}) => string | undefined,
): StatusCounts {
  let present = 0;
  let absent = 0;
  let halfDays = 0;
  let leaveDays = 0;

  for (const row of rows) {
    const status = normalizeAttendanceStatus(row.status);
    if (status === 'Present') present += 1;
    else if (status === 'Absent') absent += 1;
    else if (status === 'Half Day') halfDays += 1;
    else if (status === 'Leave') {
      const date = dateOf ? dateOf(row) : row.date;
      if (!date || leaveMap.has(date)) leaveDays += 1;
    }
  }

  return {present, absent, halfDays, leaveDays};
}

/**
 * Mirrors the web: present counts fully, half days half, and eligible days
 * exclude approved leave. Capped at 100%.
 */
export function calculateAttendancePercentage(
  present: number,
  halfDays: number,
  workingDays: number,
  leaveDays: number,
): number | null {
  const eligibleDays = workingDays - leaveDays;
  if (eligibleDays <= 0) return null;
  return Math.min(100, ((present + halfDays * 0.5) / eligibleDays) * 100);
}

/** Counts weekday, non-holiday days in an inclusive range. */
export function countWorkingDays(
  start: Date,
  end: Date,
  holidayMap: Map<string, unknown>,
): number {
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    return 0;
  }

  let count = 0;
  let cursor = new Date(start);

  while (cursor <= end) {
    const key = localDateKey(cursor);
    if (!isWeekend(cursor) && !holidayMap.has(key)) {
      count += 1;
    }
    cursor = addDays(cursor, 1);
  }

  return count;
}

export function attendancePercentageLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `${Number(value.toFixed(1))}%`;
}

/**
 * Teacher roll-up percentage: present days over marked days, rounded to a
 * whole number, mirroring the web `attendancePercentage` helper.
 */
export function teacherAttendancePercentage(
  range: {present?: number; marked_days?: number} | null | undefined,
): number {
  const marked = Number(range?.marked_days) || 0;
  const present = Number(range?.present) || 0;
  return marked ? Math.round((100 * present) / marked) : 0;
}
