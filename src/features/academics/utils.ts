/**
 * Holiday date/grouping/summary/calendar helpers ported from the web
 * `utils/holidayRange.js`, plus class/subject filtering and sorting used by
 * the three admin academic screens. Dates are calendar dates (`YYYY-MM-DD`)
 * and never shifted by UTC or daylight saving — reusing `src/shared/format.ts`
 * where it already covers the same operation.
 */

import {
  formatCalendarDate,
  todayIso,
} from '@/shared/format';
import type {Holiday, HolidayGroup} from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Holidays rows are category-agnostic; fallback to "other" if the value is missing. */
export const HOLIDAY_CATEGORIES = [
  {value: 'national', label: 'National Holiday', tone: 'national', emoji: '🏛️'},
  {value: 'religious', label: 'Religious Holiday', tone: 'religious', emoji: '✨'},
  {value: 'school_event', label: 'School Event', tone: 'schoolEvent', emoji: '🏫'},
  {value: 'vacation', label: 'Vacation / School Break', tone: 'vacation', emoji: '🌴'},
  {value: 'other', label: 'Other', tone: 'other', emoji: '🗓️'},
];

const CATEGORY_BY_VALUE = new Map(
  HOLIDAY_CATEGORIES.map(item => [item.value, item]),
);

/** Icons mirrored from the web UI for category chips. */
export const CATEGORY_ICONS: Record<string, string> = {
  national: 'Flag',
  religious: 'Church',
  school_event: 'School',
  vacation: 'Palmtree',
  other: 'Sparkles',
};

/** Category name used by a row's category chip. */
export function holidayCategoryLabel(category: string | null): string {
  return CATEGORY_BY_VALUE.get(category ?? 'other')?.label ?? 'Other';
}

/** Tone used by a row's category chip. */
export function holidayCategoryTone(category: string | null): string {
  return CATEGORY_BY_VALUE.get(category ?? 'other')?.tone ?? 'other';
}

/** Emoji used by a row's category chip. */
export function holidayCategoryEmoji(category: string | null): string {
  return CATEGORY_BY_VALUE.get(category ?? 'other')?.emoji ?? '🗓️';
}

/** Parse a `YYYY-MM-DD` string as a local date at noon, or null when invalid.
 *
 *  Parsing `new Date("2026-11-08")` treats the value as UTC and then formats
 *  back in local time, which shifts the day west of Greenwich. Splitting the
 *  parts avoids that, and noon is used so a DST jump cannot move it.
 */
export function parseHolidayDate(value: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const parsed = new Date(year, month - 1, day, 12, 0, 0);
  // The Date constructor rolls impossible parts over ("2026-13-01" becomes
  // January 2027), which would silently shift a range. Round-tripping the
  // components is the only way to tell a real date from a rolled-over one.
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function toIso(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

/** Whole days from `from` to `to`; negative if `to` is earlier. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/** Number of days a span covers, counting both ends. A reversed span is 0. */
export function rangeLength(startIso: string, endIso: string): number {
  const start = parseHolidayDate(startIso);
  const end = parseHolidayDate(endIso ?? startIso);
  if (!start || !end) return 0;
  return Math.max(0, daysBetween(start, end) + 1);
}

/** Collapse dated holiday rows into runs of consecutive days sharing an occasion.
 *
 *  A gap starts a new entry. Grouping across one would mark a school day closed
 *  that nobody asked for — the one mistake a holiday list must not make.
 *  Rows are sorted by date here so an API reordering cannot split a break.
 */
export function groupHolidayRows(rows: Holiday[] | null | undefined): HolidayGroup[] {
  const sorted = [...(rows || [])]
    .filter(row => row?.holiday_date && row?.occasion)
    .sort(
      (a, b) =>
        parseHolidayDate(a.holiday_date)!.getTime() -
        parseHolidayDate(b.holiday_date)!.getTime(),
    );

  const groups: HolidayGroup[] = [];
  sorted.forEach(row => {
    const previous = groups[groups.length - 1];
    if (previous) {
      const gap = daysBetween(
        parseHolidayDate(previous.end)!,
        parseHolidayDate(row.holiday_date)!,
      );
      if (gap === 1 && previous.occasion === row.occasion) {
        previous.end = row.holiday_date;
        previous.ids.push(row.holiday_id);
        previous.days += 1;
        return;
      }
    }
    groups.push({
      occasion: row.occasion,
      start: row.holiday_date,
      end: row.holiday_date,
      category: rowCategory(row),
      description: row.description || '',
      // Anchor is the first day's id: a range edit or delete addressed to any
      // day of the break reaches the whole thing server-side.
      anchor_id: row.holiday_id,
      ids: [row.holiday_id],
      days: 1,
    });
  });
  return groups;
}

/** "8 Nov 2026" for one day, "8 - 11 Nov 2026" for a span within a year,
 *  "30 Nov 2026 - 2 Jan 2027" when it crosses one. */
export function formatHolidaySpan(startIso: string, endIso: string): string {
  const start = parseHolidayDate(startIso);
  const end = parseHolidayDate(endIso ?? startIso);
  if (!start || !end) return '';
  if (startIso === endIso || !endIso) {
    return formatCalendarDate(startIso);
  }
  const sameYear = start.getFullYear() === end.getFullYear();
  if (!sameYear) {
    return `${formatCalendarDate(startIso)} - ${formatCalendarDate(endIso)}`;
  }
  const left = start.toLocaleDateString('en-GB', {
    month: 'short',
    day: 'numeric',
  });
  const right = formatCalendarDate(endIso);
  return `${left} - ${right}`;
}

/** "1 day" / "4 days", for the row summary and the delete confirmation. */
export function formatHolidayLength(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

/** "Mon, 28 Dec 2026 – Sat, 02 Jan 2027" formatted for the duration preview. */
export function formatHolidayRangeWithDays(startIso: string, endIso: string): string {
  const start = parseHolidayDate(startIso);
  const end = parseHolidayDate(endIso ?? startIso);
  if (!start || !end) return '';
  if (startIso === endIso || !endIso) {
    return formatCalendarDate(startIso);
  }
  return `${formatCalendarDate(startIso)} – ${formatCalendarDate(endIso)}`;
}

/** Groups whose dates overlap an academic year, boundaries included.
 *  A break that crosses 31 December belongs to both years it touches. */
export function groupsOverlappingYear(
  groups: HolidayGroup[] | null | undefined,
  year: {start_date: string; end_date: string} | null | undefined,
): HolidayGroup[] {
  if (!year) return groups || [];
  return (groups || []).filter(
    group => group.start <= year.end_date && group.end >= year.start_date,
  );
}

/** Upcoming / ongoing / past, relative to a plain YYYY-MM-DD date. */
export function holidayStatus(
  startIso: string,
  endIso: string,
  today: string | null | undefined,
): 'past' | 'ongoing' | 'upcoming' {
  if (!today) return 'upcoming';
  if (endIso < today) return 'past';
  if (startIso > today) return 'upcoming';
  return 'ongoing';
}

/** "Today" / "Tomorrow" / "in 12 days" for the Next Holiday card. */
export function countdownLabel(startIso: string, today: string): string {
  const start = parseHolidayDate(startIso);
  const todayDate = parseHolidayDate(today);
  if (!start || !todayDate) return '';
  const days = daysBetween(todayDate, start);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1) return `in ${days} days`;
  return `${Math.abs(days)} days ago`;
}

/** Normalise a stored row to the category the UI should render. */
export function rowCategory(row: Holiday): string {
  return holidayCategoryLabel(row.category ?? null).toLowerCase() === 'other'
    ? 'other'
    : CATEGORY_BY_VALUE.get(row.category ?? 'other')?.value ?? 'other';
}

/** The four dashboard cards, always derived from the real groups. */
export function summarizeHolidays(
  groups: HolidayGroup[] | null | undefined,
  today: string,
  year: {start_date: string; end_date: string} | null | undefined,
): {
  totalHolidays: number;
  upcomingHolidays: number;
  totalDaysOff: number;
  nextHoliday: HolidayGroup | null;
  daysUntilNext: string;
} {
  const scoped = groupsOverlappingYear(groups, year);
  const upcoming = scoped.filter(group => group.end >= today);
  const next = [...upcoming].sort((a, b) => a.start.localeCompare(b.start))[0] || null;
  const totalDaysOff = scoped.reduce((sum, group) => {
    if (!year) return sum + group.days;
    const start = group.start < year.start_date ? year.start_date : group.start;
    const end = group.end > year.end_date ? year.end_date : group.end;
    return sum + rangeLength(start, end);
  }, 0);
  return {
    totalHolidays: scoped.length,
    upcomingHolidays: scoped.filter(group => group.start >= today).length,
    totalDaysOff,
    nextHoliday: next,
    daysUntilNext: next ? countdownLabel(next.start, today) : '',
  };
}

/** `{ 'YYYY-MM-DD': group }` for every day a group covers. */
export function holidayDateMap(groups: HolidayGroup[] | null | undefined): Map<string, HolidayGroup> {
  const map = new Map<string, HolidayGroup>();
  for (const group of groups || []) {
    const start = parseHolidayDate(group.start);
    const end = parseHolidayDate(group.end);
    if (!start || !end) continue;
    for (let cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      map.set(toIso(cursor), group);
    }
  }
  return map;
}

/** Six Sunday-first weeks covering a month, including spill-over days.
 *  Fixed at 42 cells so the calendar does not jump height between months. */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  today: string = '',
): Array<{iso: string; day: number; inMonth: boolean; isWeekend: boolean; isToday: boolean}> {
  const first = new Date(year, monthIndex, 1, 12);
  const gridStart = new Date(year, monthIndex, 1 - first.getDay(), 12);
  return Array.from({length: 42}, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
      12,
    );
    const iso = toIso(date);
    return {
      iso,
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex,
      isWeekend: date.getDay() === 0 || date.getDay() === 6,
      isToday: Boolean(today) && iso === today,
    };
  });
}

const MONTH_NAMES = [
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

export function monthTitle(year: number, monthIndex: number): string {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

/** Shift a (year, monthIndex) pair by whole months, rolling the year. */
export function shiftMonth(
  year: number,
  monthIndex: number,
  offset: number,
): {year: number; monthIndex: number} {
  const next = new Date(year, monthIndex + offset, 1, 12);
  return {year: next.getFullYear(), monthIndex: next.getMonth()};
}

/** Today's date as a plain local YYYY-MM-DD string. */
export function academicsTodayIso(): string {
  return todayIso();
}

/** Class list filtering. `GET /classes` already returns only active classes,
 *  so status filtering is a no-op; keep it for API parity without a dead filter.
 */
export interface ClassFilters {
  search: string;
  teacherId: string | null;
  studentCount: 'all' | '0' | '1-20' | '21-50' | '51+';
  sortBy: 'name' | 'students' | 'teacher';
}

export function filterClasses(
  classes: SchoolClassInput[],
  teachers: TeacherInput[],
  filters: ClassFilters,
): SchoolClassInput[] {
  const query = filters.search.trim().toLowerCase();
  const list = classes.filter(cls => {
    const matchesSearch =
      !query || (cls.name || '').toLowerCase().includes(query);
    const matchesTeacher =
      !filters.teacherId ||
      cls.class_teacher_staff_id === Number(filters.teacherId);
    const studentCount = cls.student_count || 0;
    let matchesStudentCount = true;
    if (filters.studentCount !== 'all') {
      if (filters.studentCount === '0') {
        matchesStudentCount = studentCount === 0;
      } else if (filters.studentCount === '1-20') {
        matchesStudentCount = studentCount >= 1 && studentCount <= 20;
      } else if (filters.studentCount === '21-50') {
        matchesStudentCount = studentCount >= 21 && studentCount <= 50;
      } else if (filters.studentCount === '51+') {
        matchesStudentCount = studentCount >= 51;
      }
    }
    return matchesSearch && matchesTeacher && matchesStudentCount;
  });
  return [...list].sort((a, b) => {
    if (filters.sortBy === 'name') {
      return (a.name || '').localeCompare(b.name || '');
    }
    if (filters.sortBy === 'students') {
      return (b.student_count || 0) - (a.student_count || 0);
    }
    if (filters.sortBy === 'teacher') {
      const nameByStaff = new Map(
        teachers.map(t => [t.staff_id, t.name || '']),
      );
      return (nameByStaff.get(a.class_teacher_staff_id ?? 0) || '')
        .localeCompare(nameByStaff.get(b.class_teacher_staff_id ?? 0) || '');
    }
    return 0;
  });
}

export interface SchoolClassInput {
  class_id: number;
  school_id: number;
  name: string;
  class_teacher_staff_id: number | null;
  class_teacher_id: number | null;
  student_count: number;
}

export interface TeacherInput {
  staff_id: number;
  name: string;
}

export const CLASS_STUDENT_COUNT_OPTIONS = [
  {value: 'all', label: 'All sizes'},
  {value: '0', label: '0 students'},
  {value: '1-20', label: '1–20 students'},
  {value: '21-50', label: '21–50 students'},
  {value: '51+', label: '51+ students'},
] as const;

export const CLASS_SORT_OPTIONS = [
  {value: 'name', label: 'Class (A – Z)'},
  {value: 'students', label: 'Student count'},
  {value: 'teacher', label: 'Class teacher'},
] as const;

/** Subject list filtering + sorting (A-Z / Z-A only; no Newest/Oldest). */
export interface SubjectFilters {
  search: string;
  status: 'all' | 'active' | 'inactive';
  sortBy: 'A-Z' | 'Z-A';
}

export function filterSubjects(subjects: SubjectInput[], filters: SubjectFilters): SubjectInput[] {
  const query = filters.search.trim().toLowerCase();
  const list = subjects.filter(s => {
    const matchesSearch =
      !query ||
      `${s.name || ''} ${s.code || ''}`.toLowerCase().includes(query);
    const isActive = s.is_active === true;
    const matchesStatus =
      filters.status === 'all' ||
      (filters.status === 'active' && isActive) ||
      (filters.status === 'inactive' && !isActive);
    return matchesSearch && matchesStatus;
  });
  return [...list].sort((a, b) => {
    if (filters.sortBy === 'A-Z') return (a.name || '').localeCompare(b.name || '');
    return (b.name || '').localeCompare(a.name || '');
  });
}

export interface SubjectInput {
  subject_id: number;
  school_id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  classes_assigned: number;
}

export const SUBJECT_STATUS_OPTIONS = [
  {value: 'all', label: 'All Status'},
  {value: 'active', label: 'Active'},
  {value: 'inactive', label: 'Inactive'},
] as const;

export const SUBJECT_SORT_OPTIONS = [
  {value: 'A-Z', label: 'Subject (A – Z)'},
  {value: 'Z-A', label: 'Subject (Z – A)'},
] as const;
