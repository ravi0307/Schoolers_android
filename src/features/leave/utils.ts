import {formatCalendarDate, formatDateTime} from '@/shared/format';
import type {
  AcademicYear,
  Holiday,
  LeaveActivityEvent,
  LeaveFormDraft,
  LeaveFormErrors,
  LeaveRequest,
  LeaveYearOption,
  ParentChild,
} from './types';

export type LeaveTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export const LEAVE_TYPES = [
  'Sick Leave',
  'Medical Leave',
  'Personal Leave',
  'Casual Leave',
  'Family Function',
  'Emergency Leave',
  'Other',
];

export const LEAVE_STATUS_OPTIONS = [
  {value: 'all', label: 'All Statuses'},
  {value: 'Approved', label: 'Approved'},
  {value: 'Pending', label: 'Pending'},
  {value: 'Rejected', label: 'Rejected'},
  {value: 'Cancelled', label: 'Cancelled'},
];

export const MAX_REASON = 250;
export const PAGE_SIZE = 5;

function parseCalendarDate(value?: string | null): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export function displayRequestId(leaveId: number | null | undefined): string {
  if (leaveId == null) return '—';
  return `LV-${String(leaveId).padStart(4, '0')}`;
}

/** Inclusive calendar-day count, matching the date-only leave service. */
export function calendarDays(
  from: string | null | undefined,
  to: string | null | undefined,
): number {
  const start = parseCalendarDate(from);
  const end = parseCalendarDate(to);
  if (!start || !end) return 0;
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return days > 0 ? days : 0;
}

export function leaveDays(
  from: string | null | undefined,
  to: string | null | undefined,
  duration: 'Full Day' | 'Half Day' = 'Full Day',
): number {
  const factor = duration === 'Half Day' ? 0.5 : 1;
  return calendarDays(from, to) * factor;
}

export function formatDays(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function dayLabel(value: number): string {
  const label = formatDays(value);
  return `${label} ${value === 1 ? 'day' : 'days'}`;
}

export function dateRange(
  from: string | null | undefined,
  to: string | null | undefined,
): string {
  const start = formatCalendarDate(from);
  const end = formatCalendarDate(to);
  if (!start && !end) return '—';
  return start === end ? start : `${start} – ${end}`;
}

export function leaveTypeLabel(leave: LeaveRequest | null | undefined): string {
  return leave?.leave_type || 'Leave';
}

export function leaveStatusLabel(status: string | null | undefined): string {
  return String(status || 'Pending');
}

export function leaveStatusTone(status: string | null | undefined): LeaveTone {
  const value = String(status || '').toLowerCase();
  if (value === 'approved') return 'success';
  if (value === 'pending') return 'warning';
  if (value === 'rejected') return 'danger';
  return 'neutral';
}

export function leaveTypeTone(type: string | null | undefined): LeaveTone {
  if (type === 'Sick Leave' || type === 'Emergency Leave') return 'danger';
  if (type === 'Medical Leave') return 'info';
  if (type === 'Personal Leave') return 'primary';
  if (type === 'Casual Leave') return 'warning';
  if (type === 'Family Function') return 'success';
  return 'neutral';
}

/**
 * Prefer the verified student id; only legacy rows without it fall back to
 * the child's name, and only when the name is not shared by siblings.
 */
export function leaveBelongsToChild(
  leave: LeaveRequest | null | undefined,
  child: ParentChild | null | undefined,
  children: ParentChild[],
): boolean {
  if (!leave || !child || leave.requester_type !== 'Student') return false;
  if (leave.student_id != null) {
    return String(leave.student_id) === String(child.student_id);
  }
  const duplicateName = children.some(
    kid =>
      String(kid.student_id) !== String(child.student_id) &&
      kid.name === child.name,
  );
  return !duplicateName && leave.requester_name === child.name;
}

export function childForLeave(
  leave: LeaveRequest | null | undefined,
  children: ParentChild[],
  fallback: ParentChild | null = null,
): ParentChild | null {
  if (!leave) return fallback;
  if (leave.student_id != null) {
    return (
      children.find(
        kid => String(kid.student_id) === String(leave.student_id),
      ) || fallback
    );
  }
  const matches = children.filter(kid => kid.name === leave.requester_name);
  return matches.length === 1 ? matches[0] : fallback;
}

/** Every date in an inclusive range, capped so malformed rows cannot hang. */
export function eachDateIso(
  from: string | null | undefined,
  to: string | null | undefined,
): string[] {
  const start = parseCalendarDate(from);
  const end = parseCalendarDate(to);
  if (!start || !end || start > end) return [];
  const dates: string[] = [];
  const cursor = new Date(start);
  for (let index = 0; index < 366 && cursor <= end; index += 1) {
    dates.push(isoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function dateOverlaps(
  leave: LeaveRequest | null | undefined,
  start: string | null | undefined,
  end: string | null | undefined,
): boolean {
  if (!leave || !start || !end) return false;
  return leave.from_date <= end && leave.to_date >= start;
}

/** April–March academic years: Jan–Mar belongs to the previous start year. */
export function academicStartYear(date: Date): number {
  return date.getMonth() < 3 ? date.getFullYear() - 1 : date.getFullYear();
}

function academicYearLabel(year: AcademicYear): string {
  if (year.name) return year.name;
  const start = parseCalendarDate(year.start_date);
  const end = parseCalendarDate(year.end_date);
  if (!start || !end) return 'Academic year';
  return `${start.getFullYear()} – ${end.getFullYear()}`;
}

/**
 * Build the year filter from backend academic years plus any academic year
 * touched by a leave request, so cross-year history remains selectable.
 */
export function yearOptionsFrom(
  source: AcademicYear[],
  leaves: LeaveRequest[],
): LeaveYearOption[] {
  const options = new Map<string, LeaveYearOption>();
  for (const year of source) {
    if (!year?.year_id || !year?.start_date || !year?.end_date) continue;
    options.set(String(year.year_id), {
      id: String(year.year_id),
      label: academicYearLabel(year),
      start_date: year.start_date,
      end_date: year.end_date,
    });
  }
  for (const leave of leaves) {
    const from = parseCalendarDate(leave.from_date);
    if (!from) continue;
    const to = parseCalendarDate(leave.to_date) || from;
    const firstYear = academicStartYear(from);
    const lastYear = Math.max(firstYear, academicStartYear(to));
    for (let startYear = firstYear; startYear <= lastYear; startYear += 1) {
      const id = String(startYear);
      if (options.has(id)) continue;
      options.set(id, {
        id,
        label: `${startYear} – ${startYear + 1}`,
        start_date: `${startYear}-04-01`,
        end_date: `${startYear + 1}-03-31`,
      });
    }
  }
  return [...options.values()].sort((a, b) =>
    b.start_date.localeCompare(a.start_date),
  );
}

export function leaveInYear(
  leave: LeaveRequest,
  year: LeaveYearOption | null,
): boolean {
  if (!year) return true;
  return dateOverlaps(leave, year.start_date, year.end_date);
}

/** Count only the part of a cross-year request inside the selected year. */
export function leaveDaysInYear(
  leave: LeaveRequest,
  year: LeaveYearOption | null,
): number {
  if (!year) return leaveDays(leave.from_date, leave.to_date);
  const from =
    leave.from_date > year.start_date ? leave.from_date : year.start_date;
  const to = leave.to_date < year.end_date ? leave.to_date : year.end_date;
  return leaveDays(from, to);
}

export function buildLeaveActivity(
  leaves: LeaveRequest[],
): LeaveActivityEvent[] {
  const events: LeaveActivityEvent[] = [];
  for (const leave of leaves) {
    const range = dateRange(leave.from_date, leave.to_date);
    const label = leaveTypeLabel(leave);
    const id = displayRequestId(leave.leave_id);
    if (leave.created_at) {
      events.push({
        id: `${leave.leave_id}-submitted`,
        kind: 'submitted',
        title: 'Leave Request Submitted',
        description: `${label} (${id}) for ${range} has been submitted.`,
        at: leave.created_at,
        remark: null,
      });
    }
    if (leave.status === 'Approved' || leave.status === 'Rejected') {
      events.push({
        id: `${leave.leave_id}-reviewed`,
        kind: leave.status === 'Approved' ? 'approved' : 'rejected',
        title:
          leave.status === 'Approved' ? 'Leave Approved' : 'Leave Rejected',
        description:
          leave.status === 'Approved'
            ? `${label} (${id}) for ${range} has been approved.`
            : `${label} (${id}) for ${range} was not approved.`,
        at: leave.reviewed_at || leave.created_at || '',
        remark: leave.review_remark,
      });
    }
  }
  return events
    .filter(event => Boolean(event.at))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * Active leave only: cancelled requests are not closures; approved wins over
 * pending when requests overlap, while rejected stays visible as an outcome.
 */
export function buildLeaveCalendarMap(
  leaves: LeaveRequest[],
): Map<string, string> {
  const priority: Record<string, number> = {
    Rejected: 1,
    Pending: 2,
    Approved: 3,
  };
  const map = new Map<string, string>();
  for (const leave of leaves) {
    const weight = priority[leave.status];
    if (!weight) continue;
    for (const iso of eachDateIso(leave.from_date, leave.to_date)) {
      const current = map.get(iso);
      if (!current || weight > (priority[current] ?? 0)) {
        map.set(iso, leave.status);
      }
    }
  }
  return map;
}

/** Calendar cells for one month, padded to complete weeks (Sunday first). */
export function buildMonthCells(
  year: number,
  monthIndex: number,
): (number | null)[] {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({length: firstWeekday}, () => null),
    ...Array.from({length: daysInMonth}, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function holidaySet(holidays: Holiday[]): Set<string> {
  return new Set(
    holidays
      .map(holiday => holiday?.holiday_date)
      .filter((value): value is string => Boolean(value)),
  );
}

export interface LeaveDraftValidation {
  errors: LeaveFormErrors;
  duplicate: LeaveRequest | null;
}

export function validateLeaveDraft(params: {
  draft: LeaveFormDraft;
  children: ParentChild[];
  leaves: LeaveRequest[];
  editingId?: number | null;
}): LeaveDraftValidation {
  const {draft, children, leaves, editingId = null} = params;
  const errors: LeaveFormErrors = {};
  const child = children.find(
    kid => String(kid.student_id) === String(draft.studentId),
  );
  if (!child) errors.studentId = 'Choose your child.';
  if (!draft.leaveType) errors.leaveType = 'Choose a leave type.';
  if (!draft.fromDate) errors.fromDate = 'Choose a start date.';
  if (!draft.toDate) errors.toDate = 'Choose an end date.';
  if (draft.fromDate && draft.toDate && draft.toDate < draft.fromDate) {
    errors.toDate = 'The end date must be on or after the start date.';
  }
  const reason = draft.reason.trim();
  if (!reason) {
    errors.reason = 'Add a short reason for this leave request.';
  } else if (draft.reason.length > MAX_REASON) {
    errors.reason = `Keep the reason within ${MAX_REASON} characters.`;
  }

  const duplicate =
    leaves.find(
      leave =>
        String(leave.leave_id) !== String(editingId) &&
        ['Pending', 'Approved'].includes(leave.status) &&
        leaveBelongsToChild(leave, child, children) &&
        dateOverlaps(leave, draft.fromDate, draft.toDate),
    ) ?? null;
  if (duplicate && !errors.fromDate && !errors.toDate) {
    errors.toDate = `This child already has ${duplicate.status.toLowerCase()} leave covering these dates.`;
  }

  return {errors, duplicate};
}

/** Formats the selected range for the apply sheet's day summary. */
export function leaveRangeSummary(
  from: string,
  to: string,
  holidays: Holiday[],
): {days: number; weekendCount: number; holidayCount: number} {
  const dates = eachDateIso(from, to);
  const holidaysOnRange = holidaySet(holidays);
  let weekendCount = 0;
  let holidayCount = 0;
  for (const iso of dates) {
    const date = parseCalendarDate(iso);
    if (!date) continue;
    const weekday = date.getDay();
    if (weekday === 0 || weekday === 6) weekendCount += 1;
    if (holidaysOnRange.has(iso)) holidayCount += 1;
  }
  return {days: calendarDays(from, to), weekendCount, holidayCount};
}

export function formatLeaveTimestamp(value: string | null | undefined): string {
  return value ? formatDateTime(value) : '—';
}

/** Admin leave queue — mirrors the web `/admin/leave` filters and defaults. */

export const ADMIN_LEAVE_ROLES = [
  'Teacher',
  'Staff',
  'Student',
  'Pilot',
] as const;

export const ADMIN_LEAVE_ROLE_OPTIONS = [
  {value: 'all', label: 'All roles'},
  ...ADMIN_LEAVE_ROLES.map(role => ({value: role, label: role})),
];

export const ADMIN_LEAVE_STATUS_OPTIONS = [
  {value: 'all', label: 'All statuses'},
  {value: 'Pending', label: 'Pending'},
  {value: 'Approved', label: 'Approved'},
  {value: 'Rejected', label: 'Rejected'},
];

export const ADMIN_LEAVE_SORT_OPTIONS = [
  {value: 'newest', label: 'Newest first'},
  {value: 'oldest', label: 'Oldest first'},
];

export type AdminLeaveSort = 'newest' | 'oldest';

export interface AdminLeaveFilters {
  search: string;
  role: string;
  status: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
  sort: AdminLeaveSort;
}

export const DEFAULT_ADMIN_LEAVE_FILTERS: AdminLeaveFilters = {
  search: '',
  role: 'all',
  status: 'all',
  fromDate: '',
  toDate: '',
  sort: 'newest',
};

function createdAtTime(leave: LeaveRequest): number {
  if (!leave.created_at) return 0;
  const time = new Date(leave.created_at).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/**
 * Filter semantics match the web admin page: search matches applicant name;
 * `fromDate` keeps requests starting on/after it; `toDate` keeps requests
 * ending on/before it; role/status are exact matches.
 */
export function filterAdminLeaves(
  leaves: LeaveRequest[],
  filters: AdminLeaveFilters,
): LeaveRequest[] {
  const query = filters.search.trim().toLowerCase();
  const filtered = leaves.filter(leave => {
    if (
      query &&
      !String(leave.requester_name || '')
        .toLowerCase()
        .includes(query)
    ) {
      return false;
    }
    if (filters.role !== 'all' && leave.requester_type !== filters.role) {
      return false;
    }
    if (filters.status !== 'all' && leave.status !== filters.status) {
      return false;
    }
    if (filters.fromDate && leave.from_date < filters.fromDate) return false;
    if (filters.toDate && leave.to_date > filters.toDate) return false;
    return true;
  });
  return filtered.sort((left, right) => {
    const diff = createdAtTime(left) - createdAtTime(right);
    return filters.sort === 'oldest' ? diff : -diff;
  });
}

export interface AdminLeaveCounts {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export function adminLeaveCounts(leaves: LeaveRequest[]): AdminLeaveCounts {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  for (const leave of leaves) {
    if (leave.status === 'Pending') pending += 1;
    else if (leave.status === 'Approved') approved += 1;
    else if (leave.status === 'Rejected') rejected += 1;
  }
  return {pending, approved, rejected, total: leaves.length};
}

/** Web parity: Pending is its own queue; everything else is history. */
export function splitAdminLeaves(leaves: LeaveRequest[]): {
  pending: LeaveRequest[];
  history: LeaveRequest[];
} {
  return {
    pending: leaves.filter(leave => leave.status === 'Pending'),
    history: leaves.filter(leave => leave.status !== 'Pending'),
  };
}

export function adminActiveFilterCount(filters: AdminLeaveFilters): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  if (filters.role !== 'all') count += 1;
  if (filters.status !== 'all') count += 1;
  if (filters.fromDate) count += 1;
  if (filters.toDate) count += 1;
  return count;
}

export function validateDecisionRemark(remark: string): string | null {
  return remark.trim() ? null : 'Remarks are required before submitting.';
}

export function leaveRequesterTone(
  type: string | null | undefined,
): LeaveTone {
  const value = String(type || '').toLowerCase();
  if (value === 'teacher') return 'primary';
  if (value === 'student') return 'success';
  if (value === 'staff') return 'info';
  if (value === 'pilot') return 'warning';
  return 'neutral';
}
