import {
  formatDate,
  parseIsoDate,
  localDateKey,
  addDays,
  isWeekend,
} from '@/shared/format';

/**
 * Attendance status labels (matching web)
 */
export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  Present: 'Present',
  Absent: 'Absent',
  Unmarked: 'Unmarked',
  'On leave': 'On leave',
  'Half day': 'Half Day',
};

export const ATTENDANCE_STATUS_TONES: Record<string, 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'info'> = {
  Present: 'success',
  Absent: 'danger',
  Unmarked: 'neutral',
  'On leave': 'warning',
  'Half day': 'info',
};

/**
 * Workflow status labels
 */
export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  unmarked: 'Unmarked',
  submitted: 'Submitted',
  locked: 'Locked',
};

export const WORKFLOW_STATUS_TONES: Record<string, 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'info'> = {
  draft: 'primary',
  unmarked: 'warning',
  submitted: 'success',
  locked: 'danger',
};

/**
 * Filter options for attendance lists
 */
export const ATTENDANCE_FILTER_OPTIONS = {
  status: [
    {value: 'all', label: 'All Status'},
    {value: 'Present', label: 'Present'},
    {value: 'Absent', label: 'Absent'},
  ],
  sort: [
    {value: 'newest', label: 'Newest First'},
    {value: 'oldest', label: 'Oldest First'},
  ],
} as const;

/**
 * Teacher filter options (includes Unmarked)
 */
export const TEACHER_ATTENDANCE_FILTER_OPTIONS = {
  status: [
    {value: 'all', label: 'All Status'},
    {value: 'Present', label: 'Present'},
    {value: 'Absent', label: 'Absent'},
    {value: 'Unmarked', label: 'Unmarked'},
  ],
  sort: [
    {value: 'newest', label: 'Newest First'},
    {value: 'oldest', label: 'Oldest First'},
  ],
} as const;

/**
 * Teacher attendance categories (for attendance history)
 */
export const TEACHER_ATTENDANCE_CATEGORIES = [
  {value: 'all', label: 'All Categories'},
  {value: 'attendance', label: 'Attendance'},
  {value: 'correction', label: 'Corrections'},
] as const;

/**
 * Generate month options (current + previous 12 months)
 */
export function generateMonthOptions(baseMonth?: string): {key: string; label: string}[] {
  const base = baseMonth ? parseIsoDate(baseMonth + '-01') : new Date();
  const options: {key: string; label: string}[] = [];

  for (let i = 12; i >= 0; i--) {
    const date = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    options.push({
      key,
      label: formatDate(localDateKey(date), 'MMM yyyy'),
    });
  }

  return options;
}

/**
 * Generate academic year month options
 */
export function generateAcademicYearMonthOptions(
  yearStart: string,
  yearEnd: string,
): {key: string; label: string}[] {
  const start = parseIsoDate(yearStart);
  const end = parseIsoDate(yearEnd);
  const options: {key: string; label: string}[] = [];

  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= last && options.length < 24) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    options.push({
      key,
      label: formatDate(localDateKey(cursor), 'MMMM yyyy'),
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  return options;
}

/**
 * Build a calendar grid for a month
 */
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

/**
 * Attendance status for a calendar day
 */
export type CalendarDayStatus =
  | 'Present'
  | 'Absent'
  | 'Leave'
  | 'Half Day'
  | 'Holiday'
  | 'Future'
  | 'Weekend'
  | 'Not Marked';

export function getCalendarDayStatus(
  dateKey: string,
  attendanceByDate: Map<string, {status: string; check_in?: string; check_out?: string}>,
  leaveMap: Map<string, unknown>,
  holidayMap: Map<string, unknown>,
  todayKey: string,
): CalendarDayStatus {
  if (holidayMap.has(dateKey)) return 'Holiday';

  const attendance = attendanceByDate.get(dateKey);
  if (attendance) {
    const status = attendance.status;
    if (status === 'Present') return 'Present';
    if (status === 'Absent') return 'Absent';
    if (status === 'Half day') return 'Half Day';
    if (status === 'On leave') return 'Leave';
    return 'Not Marked';
  }

  if (leaveMap.has(dateKey)) return 'Leave';

  if (dateKey > todayKey) return 'Future';

  const date = parseIsoDate(dateKey);
  if (isWeekend(date)) return 'Weekend';

  return 'Not Marked';
}

/**
 * Format time for display (HH:MM -> HH:MM AM/PM)
 */
export function formatClock(value: string | null): string {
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

/**
 * Format attendance percentage
 */
export function formatPercent(value: number | null, digits = 1): string {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  if (Number.isNaN(number)) return '—';
  return `${Number(number.toFixed(digits))}%`;
}

/**
 * Format signed percentage change
 */
export function formatSignedPercent(value: number): string {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

/**
 * Count attendance statuses for summary
 */
export interface StatusCounts {
  present: number;
  absent: number;
  halfDays: number;
  leaveDays: number;
}

export function countStatuses(
  rows: {status: string}[],
  leaveMap: Map<string, unknown>,
): StatusCounts {
  let present = 0;
  let absent = 0;
  let halfDays = 0;
  let leaveDays = 0;

  for (const {status} of rows) {
    if (status === 'Present') present += 1;
    else if (status === 'Absent') absent += 1;
    else if (status === 'Half day') halfDays += 1;
    else if (status === 'On leave' && leaveMap.has(status)) leaveDays += 1;
  }

  return {present, absent, halfDays, leaveDays};
}

/**
 * Calculate attendance percentage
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

/**
 * Count working days between two dates
 */
export function countWorkingDays(
  start: Date,
  end: Date,
  holidayMap: Map<string, unknown>,
): number {
  if (start > end) return 0;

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

/**
 * Build holiday map from API response
 */
export function buildHolidayMap(holidays: any[]): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const h of holidays || []) {
    if (h.date) {
      map.set(h.date, h);
    }
  }
  return map;
}

/**
 * Build leave map from API response
 */
export function buildLeaveMap(leaves: any[]): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const leave of leaves || []) {
    if (leave.date_from && leave.date_to) {
      const start = parseIsoDate(leave.date_from);
      const end = parseIsoDate(leave.date_to);
      let cursor = new Date(start);
      while (cursor <= end) {
        map.set(localDateKey(cursor), leave);
        cursor = addDays(cursor, 1);
      }
    }
  }
  return map;
}

/**
 * Get initials from name
 */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}