/**
 * Pure helpers for the shared Timetable module.
 *
 * The web app keeps these rules in `utils/timetableFlow.js`,
 * `utils/teacherTimetable.js` and the three role pages. Mirroring them here
 * keeps the parent, teacher and admin grids, KPIs and validation in agreement
 * and makes each rule unit-testable without rendering a screen.
 */

import {addDays, localDateKey, parseIsoDate} from '@/shared/format';
import type {
  AdminPeriodDraft,
  AdminPeriodErrors,
  AdminPeriodRow,
  ParentLesson,
  ParentLessonBounds,
  ParentPeriodRow,
  ParentUpdateItem,
  ParentUpcomingItem,
  Period,
  SchoolClass,
  Subject,
  TeacherBreakdownItem,
  TeacherClassOption,
  TeacherPeriodRow,
  TeacherResponsibilities,
  TeacherTimelineItem,
  TeacherTimetableDay,
  TeacherTimetableEntry,
  TeacherTimetableWeek,
  TeacherWorkload,
  TimetableAcademicEvent,
  TimetableCreatePeriodPayload,
  TimetableDayCode,
  TimetableEntry,
  TimetableEntryUpdatePayload,
  TimetableStatus,
  TimetableWeek,
  WeekColumn,
} from './types';

export const TIMETABLE_DAYS: TimetableDayCode[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

export const WEEKEND_DAYS = new Set<string>(['Sat', 'Sun']);

export const DAY_FULL_NAMES: Record<TimetableDayCode, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const SUBJECT_TONE_COUNT = 10;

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

// ---- Date / week helpers ----------------------------------------------------

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Parse `YYYY-MM-DD` as a local calendar day, rejecting impossible dates. */
export function parseLocalDate(
  value: Date | string | null | undefined,
): Date | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value !== 'string' || !value.trim()) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/** Return `YYYY-MM-DD` in local time ('' for unparseable input). */
export function toIsoDate(value: Date | string | null | undefined): string {
  const date = parseLocalDate(value);
  if (!date) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}`;
}

/** Return the Monday of the week containing `value`. */
export function startOfWeekIso(
  value: Date | string = new Date(),
): string {
  const date = parseLocalDate(value);
  if (!date) return '';
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return toIsoDate(monday);
}

/** Shift an ISO week start by whole weeks. */
export function shiftWeekIso(weekStartIso: string, weeks: number): string {
  const [year, month, day] = String(weekStartIso || '')
    .split('-')
    .map(Number);
  if (!year || !month || !day) return '';
  return toIsoDate(new Date(year, month - 1, day + weeks * 7));
}

export function isSameWeekIso(weekStartIso: string, otherIso: string): boolean {
  if (!weekStartIso || !otherIso) return false;
  return weekStartIso === startOfWeekIso(otherIso);
}

/** Shift an ISO date by whole days, staying in the local calendar. */
export function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = String(isoDate || '')
    .split('-')
    .map(Number);
  if (!year || !month || !day) return '';
  return toIsoDate(new Date(year, month - 1, day + days));
}

/** Format a week range, e.g. `21 Sep - 27 Sep 2026`. */
export function formatWeekRange(weekStartIso: string): string {
  const [year, month, day] = String(weekStartIso || '')
    .split('-')
    .map(Number);
  if (!year || !month || !day) return '';
  const start = new Date(year, month - 1, day);
  const end = new Date(year, month - 1, day + 6);
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} - ${end.getDate()} ${
    MONTHS_SHORT[end.getMonth()]
  } ${end.getFullYear()}`;
}

/** Readable week range with weekday names, e.g. `Mon, 9 Nov 2026 – Sat, 14 Nov 2026`. */
export function formatWeekRangeLabel(
  weekStartIso: string,
  dayCount = 6,
): string {
  const [year, month, day] = String(weekStartIso || '')
    .split('-')
    .map(Number);
  if (!year || !month || !day) return '';
  const start = new Date(year, month - 1, day);
  const span = Math.max(1, Number(dayCount) || 1);
  const end = new Date(year, month - 1, day + span - 1);
  const weekday = (date: Date) =>
    TIMETABLE_DAYS[(date.getDay() + 6) % 7];
  return `${weekday(start)}, ${start.getDate()} ${
    MONTHS_SHORT[start.getMonth()]
  } ${start.getFullYear()} – ${weekday(end)}, ${end.getDate()} ${
    MONTHS_SHORT[end.getMonth()]
  } ${end.getFullYear()}`;
}

/** Format an ISO date as `8 Nov 2026`. */
export function formatHolidayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [year, month, day] = String(isoDate).split('-').map(Number);
  if (!year || !month || !day || month > 12 || day > 31) {
    return String(isoDate);
  }
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

/** Format an ISO date as `24 Nov` without going through UTC. */
export function shortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [, month, day] = String(isoDate).split('-').map(Number);
  if (!month || !day) return String(isoDate);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

/** Build seven Monday-first columns for the selected week. */
export function buildWeekColumns<TEntry = TimetableEntry>(
  weekStartIso: string,
): WeekColumn<TEntry>[] {
  const mondayIso = startOfWeekIso(weekStartIso);
  if (!mondayIso) return [];
  const [year, month, day] = mondayIso.split('-').map(Number);
  return TIMETABLE_DAYS.map((dayCode, index) => {
    const date = new Date(year, month - 1, day + index);
    return {
      day: dayCode,
      date: toIsoDate(date),
      isHoliday: false,
      holidayName: null,
      entries: [],
    };
  });
}

type WeekLike<TEntry> = {
  days?:
    | Array<{
        day_of_week?: string | null;
        date?: string | null;
        is_holiday?: boolean | null;
        holiday_name?: string | null;
        entries?: TEntry[] | null;
      }>
    | null;
} | null | undefined;

/** Merge a timetable week response onto locally built columns. */
export function mergeWeekColumns<TEntry = TimetableEntry>(
  columns: WeekColumn<TEntry>[],
  week: WeekLike<TEntry> | TimetableWeek | TeacherTimetableWeek,
): WeekColumn<TEntry>[] {
  const days = (week as WeekLike<TEntry> | null | undefined)?.days;
  if (!days || !days.length) return columns;
  const byDay = new Map(
    days
      .filter(day => day?.day_of_week != null)
      .map(day => [String(day.day_of_week), day]),
  );
  return columns.map(column => {
    const day = byDay.get(column.day);
    if (!day) return column;
    return {
      ...column,
      date: day.date || column.date,
      isHoliday: Boolean(day.is_holiday),
      holidayName: day.holiday_name || null,
      entries: day.entries || [],
    };
  });
}

/** Monday = 0 ... Sunday = 6, matching the Monday-first week columns. */
export function weekdayIndex(value: Date | string = new Date()): number {
  const date = parseLocalDate(value);
  if (!date) return 0;
  return (date.getDay() + 6) % 7;
}

export function minutesSinceMidnight(value: Date = new Date()): number {
  return value.getHours() * 60 + value.getMinutes();
}

// ---- Column visibility ------------------------------------------------------

/** Parent grid: Mon–Sat always; Sunday only when it has entries or a holiday. */
export function visibleParentColumns(
  columns: WeekColumn<TimetableEntry>[],
): WeekColumn<TimetableEntry>[] {
  return columns.filter(
    column =>
      column.day !== 'Sun' ||
      column.entries.length > 0 ||
      column.isHoliday,
  );
}

/** Teacher grid: Mon–Fri always; weekends only when they carry entries. */
export function inTeachingWeek(day: {
  day_of_week?: string | null;
  day?: string | null;
  entries?: unknown[] | null;
} | null | undefined): boolean {
  if (!day) return false;
  const weekday = day.day_of_week || day.day || '';
  if (!WEEKEND_DAYS.has(weekday)) return true;
  return Array.isArray(day.entries) && day.entries.length > 0;
}

export function visibleTeacherColumns<TEntry = TimetableEntry>(
  columns: WeekColumn<TEntry>[],
): WeekColumn<TEntry>[] {
  return columns.filter(column =>
    inTeachingWeek({
      day_of_week: column.day,
      entries: column.entries,
    }),
  );
}

/** Admin grid: Mon–Sat, plus Sunday only when entries exist. */
export function visibleAdminColumns(
  columns: WeekColumn<TimetableEntry>[],
): WeekColumn<TimetableEntry>[] {
  return columns.filter(
    column => column.day !== 'Sun' || column.entries.length > 0,
  );
}

// ---- Time helpers -----------------------------------------------------------

/** `"09:40"` / `"09:40:00"` -> minutes since midnight, or null. */
export function minutesFromTime(
  value: string | null | undefined,
): number | null {
  if (value == null || value === '') return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value).trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Convert a time value to `HH:MM` 24-hour input format ('' if unparseable). */
export function toTimeInput(value: string | null | undefined): string {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i.exec(
    String(value ?? '').trim(),
  );
  if (!match) return '';
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] != null ? Number(match[3]) : 0;
  const meridiem = match[4]?.toUpperCase();
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    !Number.isInteger(seconds)
  ) {
    return '';
  }
  if (minutes > 59 || seconds > 59) return '';
  if (meridiem) {
    // 12-hour clocks only allow 1–12; 00:30 AM / 13:00 PM are invalid.
    if (hours < 1 || hours > 12) return '';
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  } else if (hours > 23) {
    return '';
  }
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/** Convert 24-hour time to 12-hour display format (`8:00 AM`). */
export function displayTime(value: string | null | undefined): string {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (/am|pm/i.test(text)) return text;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(text);
  if (!match) return text;
  const hours = Number(match[1]);
  const minutes = match[2];
  if (!Number.isFinite(hours) || hours > 23) return text;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes} ${suffix}`;
}

/** `"08:00"` -> `"08:00"`, `"13:30"` -> `"01:30"`; no meridiem. */
export function paddedClock(value: string | null | undefined): string {
  if (!value) return '';
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value).trim());
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = match[2];
  if (!Number.isFinite(hours)) return '';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${pad2(hour12)}:${minutes}`;
}

/** `"08:00" + "08:45"` -> `"8:00 – 8:45 AM"`; full suffixes when they differ. */
export function compactClockRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start || !end) return '';
  const startLabel = displayTime(start);
  const endLabel = displayTime(end);
  const startSuffix = startLabel.slice(-2);
  const endSuffix = endLabel.slice(-2);
  const strip = (value: string) =>
    value.replace(/\s?(AM|PM)$/i, '').replace(/^0/, '');
  if (startSuffix === endSuffix) {
    return `${strip(startLabel)} – ${strip(endLabel)} ${endSuffix}`;
  }
  return `${startLabel} – ${endLabel}`;
}

/** Compact period-column range: `"08:00 – 08:45"`. */
export function periodClockRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const left = paddedClock(start);
  const right = paddedClock(end);
  return left && right ? `${left} – ${right}` : left || right || '';
}

export function isValidTimeRange(
  start: string | null | undefined,
  end: string | null | undefined,
): boolean {
  const startMinutes = minutesFromTime(toTimeInput(start));
  const endMinutes = minutesFromTime(toTimeInput(end));
  return (
    startMinutes != null && endMinutes != null && startMinutes < endMinutes
  );
}

/** Human-readable time validation message ('' when the interval is valid). */
export function timeRangeError(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start || !end) return 'Set a start and end time';
  if (!toTimeInput(start) || !toTimeInput(end)) {
    return 'Enter valid times in HH:MM format';
  }
  if (!isValidTimeRange(start, end)) {
    return 'The end time must be later than the start time';
  }
  return '';
}

/** Only a real, increasing start/end pair is a usable time interval. */
export function intervalForEntry(entry: {
  period_start_time?: string | null;
  period_end_time?: string | null;
} | null | undefined): {start: number; end: number} | null {
  const start = minutesFromTime(entry?.period_start_time);
  const end = minutesFromTime(entry?.period_end_time);
  if (start == null || end == null || start >= end) return null;
  return {start, end};
}

export function entryDurationMinutes(entry: {
  period_start_time?: string | null;
  period_end_time?: string | null;
} | null | undefined): number {
  const interval = intervalForEntry(entry);
  return interval ? interval.end - interval.start : 0;
}

/** `90` -> `"1 h 30 min"`; missing times stay at zero rather than a guess. */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  if (!rest) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

/** Resolve an entry's times to `HH:MM` inputs, falling back to its period row. */
export function resolveEntryTimes(
  entry: {
    period_id?: number | null;
    period_start_time?: string | null;
    period_end_time?: string | null;
  },
  periodById: Map<string, Period> | null | undefined,
): [string, string] {
  const period = periodById?.get?.(String(entry.period_id));
  const fallback = period?.period_time
    ? String(period.period_time).split(' - ')
    : [];
  const entryStart = entry.period_start_time
    ? toTimeInput(entry.period_start_time)
    : '';
  const entryEnd = entry.period_end_time
    ? toTimeInput(entry.period_end_time)
    : '';
  return [
    entryStart || toTimeInput(fallback[0] || ''),
    entryEnd || toTimeInput(fallback[1] || ''),
  ];
}

export function getEntryTime(
  entry: {period_id: number; period_start_time?: string | null; period_end_time?: string | null},
  periodById: Map<string, Period> | null | undefined,
): string {
  if (entry.period_start_time && entry.period_end_time) {
    return `${displayTime(entry.period_start_time)} - ${displayTime(
      entry.period_end_time,
    )}`;
  }
  return periodById?.get?.(String(entry.period_id))?.period_time || '';
}

export interface CreatePeriodPayloadParams {
  start: string;
  end: string;
  subjectId: string | number | null | undefined;
  teacherId: string | number | null | undefined;
  day: string | null | undefined;
  periodId?: string | number | null;
}

export function buildCreatePeriodPayload({
  start,
  end,
  subjectId,
  teacherId,
  day,
  periodId,
}: CreatePeriodPayloadParams): TimetableCreatePeriodPayload {
  const normalizedStart = toTimeInput(start) || String(start ?? '').trim();
  const normalizedEnd = toTimeInput(end) || String(end ?? '').trim();
  const payload: TimetableCreatePeriodPayload = {
    period_time: `${displayTime(normalizedStart)} - ${displayTime(
      normalizedEnd,
    )}`,
    subject_id: subjectId ? Number(subjectId) : null,
    teacher_id: teacherId ? Number(teacherId) : null,
    day_of_week: day || null,
  };
  if (periodId) payload.period_id = Number(periodId);
  return payload;
}

export interface UpdateEntryPayloadParams {
  start: string;
  end: string;
  subjectId: string | number | null | undefined;
  teacherId: string | number | null | undefined;
  isHolidayOverride?: boolean;
}

export function buildUpdateEntryPayload({
  start,
  end,
  subjectId,
  teacherId,
  isHolidayOverride,
}: UpdateEntryPayloadParams): TimetableEntryUpdatePayload {
  // An empty selection is sent as an explicit null (the API treats null as
  // "unassign"), while an absent key would mean "leave it alone".
  const payload: TimetableEntryUpdatePayload = {
    subject_id: subjectId ? Number(subjectId) : null,
    teacher_id: teacherId ? Number(teacherId) : null,
    period_start_time: toTimeInput(start) || start,
    period_end_time: toTimeInput(end) || end,
  };
  if (isHolidayOverride !== undefined) {
    payload.is_holiday_override = isHolidayOverride;
  }
  return payload;
}

export function addMinutesToTime(
  start: string | null | undefined,
  minutes: number,
): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(start || '');
  if (!match) return '';
  const total = Math.min(
    Number(match[1]) * 60 + Number(match[2]) + minutes,
    23 * 60 + 59,
  );
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

// ---- Parent helpers ---------------------------------------------------------

export function parentBreakTitle(start: string | null | undefined): string {
  const minutes = minutesFromTime(start);
  return minutes != null && minutes >= 11 * 60 && minutes < 15 * 60
    ? 'Lunch Break'
    : 'Break';
}

export interface BuildParentLessonsParams {
  columns: WeekColumn<TimetableEntry>[];
  periodById: Map<string, Period>;
  subjectNames: Map<string, string>;
  teacherNames: Map<string, string>;
}

/**
 * Resolve recurring weekday entries into concrete parent lessons, dropping
 * paused holiday rows and entries whose times cannot be parsed.
 */
export function buildParentLessons({
  columns,
  periodById,
  subjectNames,
  teacherNames,
}: BuildParentLessonsParams): ParentLesson[] {
  const lessons: ParentLesson[] = [];
  columns.forEach((column, dayIndex) => {
    column.entries.forEach((entry, index) => {
      if (column.isHoliday && !entry.is_holiday_override) return;
      const [start, end] = resolveEntryTimes(entry, periodById);
      const startMinutes = minutesFromTime(start);
      const endMinutes = minutesFromTime(end);
      if (startMinutes == null || endMinutes == null) return;

      const period = periodById.get(String(entry.period_id));
      const [baseStart, baseEnd] = period?.period_time
        ? String(period.period_time).split(' - ').map(toTimeInput)
        : [];

      lessons.push({
        key: `${column.day}-${entry.entry_id ?? index}`,
        entry,
        day: column.day,
        dayIndex,
        date: column.date,
        periodId: String(entry.period_id),
        start,
        end,
        startMinutes,
        endMinutes,
        baseStart: baseStart || null,
        baseEnd: baseEnd || null,
        isHolidayOverride: Boolean(
          column.isHoliday && entry.is_holiday_override,
        ),
        subject: entry.subject_id
          ? subjectNames.get(String(entry.subject_id)) ||
            `Subject #${entry.subject_id}`
          : 'Unassigned',
        subjectId: entry.subject_id ?? null,
        teacher: entry.teacher_id
          ? teacherNames.get(String(entry.teacher_id)) ||
            `Teacher #${entry.teacher_id}`
          : '',
      });
    });
  });
  return lessons.sort(
    (a, b) => a.dayIndex - b.dayIndex || a.startMinutes - b.startMinutes,
  );
}

/** A period is a routine break when every visible entry in it is subject-less. */
export function parentBreakPeriodIds(lessons: ParentLesson[]): Set<string> {
  const byPeriod = new Map<string, ParentLesson[]>();
  lessons.forEach(lesson => {
    const bucket = byPeriod.get(lesson.periodId);
    if (bucket) bucket.push(lesson);
    else byPeriod.set(lesson.periodId, [lesson]);
  });
  return new Set(
    [...byPeriod.entries()]
      .filter(
        ([, items]) =>
          items.length > 0 &&
          items.every(item => !item.entry.subject_id),
      )
      .map(([id]) => id),
  );
}

export interface ParentBoundsParams {
  lessons: ParentLesson[];
  isCurrentWeek: boolean;
  todayIndex: number;
  todayIso: string;
  nowMinutes: number;
  /** Routine break periods; defaults to deriving them from `lessons`. */
  breakPeriodIds?: Set<string>;
}

/**
 * The five headline parent metrics. Today is the default scope; browsing
 * another week switches the counts to that week so numbers match the grid.
 */
export function computeParentLessonBounds({
  lessons,
  isCurrentWeek,
  todayIndex,
  todayIso,
  nowMinutes,
  breakPeriodIds,
}: ParentBoundsParams): ParentLessonBounds {
  const todayLessons = isCurrentWeek
    ? lessons.filter(lesson => lesson.dayIndex === todayIndex)
    : [];
  const subjectLessons = lessons.filter(lesson => lesson.entry.subject_id);
  const classes = isCurrentWeek
    ? todayLessons.filter(lesson => lesson.entry.subject_id)
    : subjectLessons;

  const total = classes.length;
  const completed = classes.filter(
    lesson =>
      lesson.date < todayIso ||
      (lesson.date === todayIso && lesson.endMinutes <= nowMinutes),
  ).length;
  const next =
    subjectLessons.find(
      lesson =>
        lesson.date > todayIso ||
        (lesson.date === todayIso && lesson.startMinutes > nowMinutes),
    ) || null;

  const hoursSource = isCurrentWeek ? todayLessons : lessons;
  const bounds = hoursSource.reduce<{
    start: string | null;
    startMinutes: number | null;
    end: string | null;
    endMinutes: number | null;
  }>(
    (result, lesson) => ({
      start:
        result.startMinutes == null ||
        lesson.startMinutes < result.startMinutes
          ? lesson.start
          : result.start,
      startMinutes:
        result.startMinutes == null ||
        lesson.startMinutes < result.startMinutes
          ? lesson.startMinutes
          : result.startMinutes,
      end:
        result.endMinutes == null || lesson.endMinutes > result.endMinutes
          ? lesson.end
          : result.end,
      endMinutes:
        result.endMinutes == null || lesson.endMinutes > result.endMinutes
          ? lesson.endMinutes
          : result.endMinutes,
    }),
    {start: null, startMinutes: null, end: null, endMinutes: null},
  );

  // Only routine break periods count as breaks; subject-less slots in
  // assigned periods are unassigned lessons and must not appear here.
  const routineBreakIds = breakPeriodIds ?? parentBreakPeriodIds(lessons);
  const isRoutineBreak = (lesson: ParentLesson) =>
    !lesson.entry.subject_id && routineBreakIds.has(lesson.periodId);
  const breakSource = isCurrentWeek
    ? todayLessons.filter(isRoutineBreak)
    : lessons.filter(isRoutineBreak);
  const seen = new Set<string>();
  const breaks: {key: string; start: string; end: string}[] = [];
  breakSource.forEach(lesson => {
    const key = `${lesson.start}-${lesson.end}`;
    if (seen.has(key)) return;
    seen.add(key);
    breaks.push({key, start: lesson.start, end: lesson.end});
  });

  return {
    total,
    completed,
    completionPercent: total ? Math.round((completed / total) * 100) : 0,
    next,
    schoolStart: bounds.start,
    schoolEnd: bounds.end,
    breaks,
    scope: isCurrentWeek ? 'Today' : 'This week',
  };
}

/** Real schedule changes: moved slots and non-break unassigned slots. */
export function buildParentScheduleUpdates(
  lessons: ParentLesson[],
  breakPeriodIds: Set<string>,
): ParentUpdateItem[] {
  const updates: ParentUpdateItem[] = [];
  lessons.forEach(lesson => {
    if (!lesson.entry.subject_id) {
      if (breakPeriodIds.has(lesson.periodId)) return;
      updates.push({
        key: lesson.key,
        type: 'unassigned',
        title: 'Unassigned Slot',
        detail: `${lesson.day}, ${shortDate(lesson.date)} · ${displayTime(
          lesson.start,
        )} – ${displayTime(lesson.end)} has no lesson assigned.`,
        date: lesson.date,
      });
      return;
    }
    if (
      lesson.baseStart &&
      lesson.baseEnd &&
      (lesson.baseStart !== lesson.start || lesson.baseEnd !== lesson.end)
    ) {
      updates.push({
        key: lesson.key,
        type: 'moved',
        title: 'Class Rescheduled',
        detail: `${lesson.subject} (${lesson.day}, ${shortDate(
          lesson.date,
        )}) moved to ${displayTime(lesson.start)} – ${displayTime(
          lesson.end,
        )}.`,
        date: lesson.date,
      });
    }
  });
  return updates.sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );
}

/** The next subject lessons that will actually run, chronological. */
export function buildParentUpcoming(
  lessons: ParentLesson[],
  todayIso: string,
  nowMinutes: number,
): ParentUpcomingItem[] {
  return lessons
    .filter(
      lesson =>
        lesson.entry.subject_id &&
        (lesson.date > todayIso ||
          (lesson.date === todayIso && lesson.startMinutes > nowMinutes)),
    )
    .map(lesson => ({
      key: lesson.key,
      subject: lesson.subject,
      subjectId: lesson.entry.subject_id,
      day:
        lesson.date === todayIso
          ? 'Today'
          : `${lesson.day}, ${shortDate(lesson.date)}`,
      time: `${displayTime(lesson.start)} – ${displayTime(lesson.end)}`,
      teacher: lesson.teacher,
    }));
}

export interface BuildParentPeriodRowsParams {
  periods: Period[];
  lessons: ParentLesson[];
  breakPeriodIds: Set<string>;
}

/** Period rows mirror the weekly grid: one line per shared period. */
export function buildParentPeriodRows({
  periods,
  lessons,
  breakPeriodIds,
}: BuildParentPeriodRowsParams): ParentPeriodRow[] {
  const rows = new Map<
    string,
    {
      id: string;
      start: string;
      end: string;
      startMinutes: number | null;
      timeLabel: string;
    }
  >();
  periods.forEach(period => {
    const [startRaw, endRaw] = String(period.period_time || '').split(' - ');
    const start = toTimeInput(startRaw || '');
    const end = toTimeInput(endRaw || '');
    rows.set(String(period.period_id), {
      id: String(period.period_id),
      start,
      end,
      startMinutes: minutesFromTime(start),
      timeLabel: String(period.period_time || ''),
    });
  });
  lessons.forEach(lesson => {
    if (rows.has(lesson.periodId)) return;
    rows.set(lesson.periodId, {
      id: lesson.periodId,
      start: lesson.start,
      end: lesson.end,
      startMinutes: lesson.startMinutes,
      timeLabel: `${displayTime(lesson.start)} - ${displayTime(lesson.end)}`,
    });
  });
  return [...rows.values()]
    .filter(row => row.start || row.end)
    .sort(
      (a, b) =>
        (a.startMinutes ?? Number.MAX_SAFE_INTEGER) -
        (b.startMinutes ?? Number.MAX_SAFE_INTEGER),
    )
    .map((row, index) => ({
      ...row,
      no: index + 1,
      isBreak: breakPeriodIds.has(row.id),
    }));
}

export type ParentTimelineState =
  | 'break'
  | 'unassigned'
  | 'live'
  | 'done'
  | 'upcoming';

/** Slot title for subject-less entries: routine breaks stay breaks, others are unassigned. */
export function parentSlotTitle(
  lesson: ParentLesson,
  breakPeriodIds: Set<string>,
): string {
  return breakPeriodIds.has(lesson.periodId)
    ? parentBreakTitle(lesson.start)
    : 'Unassigned Slot';
}

/** Today's timeline state for a lesson or scheduled break. */
export function parentTimelineState(
  lesson: ParentLesson,
  nowMinutes: number,
  breakPeriodIds: Set<string>,
): {state: ParentTimelineState; label: string} {
  const hasSubject = Boolean(lesson.entry.subject_id);
  if (!hasSubject) {
    return breakPeriodIds.has(lesson.periodId)
      ? {state: 'break', label: parentBreakTitle(lesson.start)}
      : {state: 'unassigned', label: 'Unassigned Slot'};
  }
  if (
    lesson.startMinutes <= nowMinutes &&
    nowMinutes < lesson.endMinutes
  ) {
    return {state: 'live', label: lesson.subject};
  }
  if (lesson.endMinutes <= nowMinutes) {
    return {state: 'done', label: lesson.subject};
  }
  return {state: 'upcoming', label: lesson.subject};
}

export function parentTodayBreakLessons(lessons: ParentLesson[]): ParentLesson[] {
  return lessons.filter(lesson => !lesson.entry.subject_id);
}

// ---- Teacher helpers --------------------------------------------------------

export function subjectToneIndex(
  subjectId: number | string | null | undefined,
): number {
  const numeric = Number(subjectId);
  return Number.isFinite(numeric) && numeric > 0
    ? numeric % SUBJECT_TONE_COUNT
    : 0;
}

export function buildTeacherPeriodRows(
  periods: Period[] | null | undefined,
  entries: Array<{
    period_id?: number | null;
    period_no?: number | null;
    period_start_time?: string | null;
    period_end_time?: string | null;
  }> | null | undefined,
): TeacherPeriodRow[] {
  const rows = new Map<string, TeacherPeriodRow>();
  (periods || []).forEach(period => {
    if (period?.period_id == null) return;
    const [start = '', end = ''] = String(period.period_time || '').split(
      ' - ',
    );
    const startTime = toTimeInput(start);
    const endTime = toTimeInput(end);
    rows.set(String(period.period_id), {
      period_id: period.period_id,
      period_no: period.period_no ?? null,
      period_time:
        startTime && endTime ? `${startTime} - ${endTime}` : '',
    });
  });
  (entries || []).forEach(entry => {
    if (entry?.period_id == null) return;
    const key = String(entry.period_id);
    if (rows.has(key)) return;
    const startTime = toTimeInput(entry.period_start_time || '');
    const endTime = toTimeInput(entry.period_end_time || '');
    rows.set(key, {
      period_id: entry.period_id,
      period_no: entry.period_no ?? null,
      period_time:
        startTime && endTime ? `${startTime} - ${endTime}` : '',
    });
  });
  return [...rows.values()].sort(
    (a, b) =>
      (a.period_no ?? Number.MAX_SAFE_INTEGER) -
        (b.period_no ?? Number.MAX_SAFE_INTEGER) ||
      Number(a.period_id) - Number(b.period_id),
  );
}

export function periodClock(row: TeacherPeriodRow | null | undefined): string {
  const [start = '', end = ''] = String(row?.period_time || '').split(' - ');
  const startTime = toTimeInput(start);
  const endTime = toTimeInput(end);
  if (!startTime || !endTime) return row?.period_time || '—';
  return `${startTime} – ${endTime}`;
}

export function periodRowDuration(
  row: TeacherPeriodRow | null | undefined,
): number {
  const [start = '', end = ''] = String(row?.period_time || '').split(' - ');
  const startTime = toTimeInput(start);
  const endTime = toTimeInput(end);
  if (!startTime || !endTime) return 0;
  return entryDurationMinutes({
    period_start_time: startTime,
    period_end_time: endTime,
  });
}

/** Resolve an entry's clock from the entry itself, falling back to its period row. */
export function resolveTeacherEntryTimes(
  entry: TeacherTimetableEntry | null | undefined,
  row: TeacherPeriodRow | null | undefined,
): [string, string] {
  const [rowStart = '', rowEnd = ''] = String(row?.period_time || '').split(
    ' - ',
  );
  const fallbackStart = toTimeInput(rowStart);
  const fallbackEnd = toTimeInput(rowEnd);
  if (!entry) return [fallbackStart, fallbackEnd];
  const entryStart = toTimeInput(entry.period_start_time);
  const entryEnd = toTimeInput(entry.period_end_time);
  return [entryStart || fallbackStart, entryEnd || fallbackEnd];
}

export function teacherEntryClock(
  entry: TeacherTimetableEntry | null | undefined,
  row?: TeacherPeriodRow | null,
): string {
  if (row) {
    const [start, end] = resolveTeacherEntryTimes(entry, row);
    return start && end ? `${start} – ${end}` : '';
  }
  const start = toTimeInput(entry?.period_start_time);
  const end = toTimeInput(entry?.period_end_time);
  return start && end ? `${start} – ${end}` : '';
}

export function teacherEntryEffectiveDuration(
  entry: TeacherTimetableEntry | null | undefined,
  row: TeacherPeriodRow | null | undefined,
): number {
  const [start, end] = resolveTeacherEntryTimes(entry, row);
  const startMinutes = minutesFromTime(start);
  const endMinutes = minutesFromTime(end);
  return startMinutes != null && endMinutes != null && endMinutes > startMinutes
    ? endMinutes - startMinutes
    : 0;
}

export interface TeacherFilterValues {
  subjectId?: string | number | null;
  query?: string;
  subjectName?: string;
  teacherName?: string;
}

/** Only the loaded, authorized entries are searched; nothing is fetched here. */
export function matchesTeacherFilters(
  entry: TeacherTimetableEntry | null | undefined,
  filters: TeacherFilterValues = {},
): boolean {
  if (!entry) return false;
  const {subjectId = '', query = '', subjectName = '', teacherName = ''} =
    filters;
  if (
    subjectId !== '' &&
    subjectId != null &&
    String(entry.subject_id) !== String(subjectId)
  ) {
    return false;
  }
  const text = String(query || '')
    .trim()
    .toLocaleLowerCase();
  if (!text) return true;
  const [start, end] = String(
    (entry as TeacherTimetableEntry & {period_time?: string}).period_time ||
      '',
  ).split(' - ');
  return [
    entry.subject_name,
    subjectName,
    entry.class_name,
    entry.teacher_name,
    teacherName,
    entry.period_no != null ? `P${entry.period_no}` : '',
    entry.period_start_time,
    entry.period_end_time,
    start,
    end,
  ].some(value =>
    String(value ?? '')
      .toLocaleLowerCase()
      .includes(text),
  );
}

function currentMinutes(now: Date): number {
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

/**
 * A period is "live" only for a real assigned lesson that may run on the
 * displayed date and whose stored interval contains the local clock.
 */
export function isTeacherEntryLive(
  entry: TeacherTimetableEntry | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!entry || !entry.subject_id) return false;
  if (entry.is_active_on_date === false) return false;
  const displayedDate = toIsoDate(now);
  if (entry.date && String(entry.date) !== displayedDate) return false;
  const interval = intervalForEntry(entry);
  if (!interval) return false;
  const minutes = currentMinutes(now);
  return minutes >= interval.start && minutes < interval.end;
}

/**
 * "Earlier" is deliberately not "Completed": the API reports no attendance or
 * completion state, so an elapsed slot is only a time comparison.
 */
export function teacherEntryStatus(
  entry: TeacherTimetableEntry | null | undefined,
  now: Date = new Date(),
): TimetableStatus {
  if (!entry) return 'Free';
  if (isTeacherEntryLive(entry, now)) return 'Current';
  if (entry.is_active_on_date === false) return 'Holiday';
  if (!entry.subject_id) return 'Free';

  const interval = intervalForEntry(entry);
  const displayedDate = toIsoDate(now);
  const entryDate = entry.date ? String(entry.date) : displayedDate;

  if (entryDate < displayedDate) return 'Earlier';
  if (entryDate > displayedDate) return 'Upcoming';

  if (interval) {
    const minutes = currentMinutes(now);
    if (minutes >= interval.end) return 'Earlier';
    if (minutes < interval.start) return 'Upcoming';
  }
  return 'Scheduled';
}

/**
 * Workload comes only from GET /timetable/teacher/me/week. Period capacity is
 * the real period rows on teaching days; holidays are excluded unless a slot
 * is explicitly active there. Breaks are not configured by this endpoint.
 */
export function computeTeacherWorkload(
  week: TeacherTimetableWeek | null | undefined,
  periods: Period[] | null | undefined = [],
): TeacherWorkload {
  const days = Array.isArray(week?.days) ? week.days : [];
  const entries = days.flatMap(day =>
    Array.isArray(day?.entries) ? day.entries : [],
  );
  const activeLessonsFor = (items: TeacherTimetableEntry[]) =>
    items.filter(
      entry => entry?.subject_id != null && entry?.is_active_on_date !== false,
    );
  const activeLessons = activeLessonsFor(entries);

  const configuredPeriodIds = new Set<number>(
    (Array.isArray(periods) ? periods : [])
      .map(period => period?.period_id)
      .filter((id): id is number => id != null),
  );
  const allPeriodIds = new Set<number>(configuredPeriodIds);
  entries.forEach(entry => {
    if (entry?.period_id != null) allPeriodIds.add(entry.period_id);
  });
  const baselinePeriodIds = configuredPeriodIds.size
    ? configuredPeriodIds
    : allPeriodIds;
  const isClosedDay = (day: TeacherTimetableDay) =>
    day?.is_holiday === true || day?.is_school_day === false;

  let freePeriods = 0;
  const daily = days.map(day => {
    const dayEntries = Array.isArray(day?.entries) ? day.entries : [];
    const activeOnDay = activeLessonsFor(dayEntries);
    let capacity = 0;
    if (isClosedDay(day)) {
      capacity = new Set(
        dayEntries
          .filter(
            entry =>
              entry?.is_holiday_override &&
              entry?.is_active_on_date !== false,
          )
          .map(entry =>
            entry.period_id != null ? entry.period_id : entry.entry_id,
          )
          .filter(id => id != null),
      ).size;
    } else {
      capacity = new Set<number>([
        ...baselinePeriodIds,
        ...dayEntries
          .map(entry => entry?.period_id)
          .filter((id): id is number => id != null),
      ]).size;
    }
    freePeriods += Math.max(0, capacity - activeOnDay.length);
    return {
      day: day?.day_of_week || '',
      date: day?.date || '',
      isHoliday: Boolean(day?.is_holiday),
      periods: activeOnDay.length,
    };
  });

  const teachingDays = days.filter(
    day =>
      !isClosedDay(day) ||
      activeLessonsFor(Array.isArray(day?.entries) ? day.entries : []).some(
        entry => entry?.is_holiday_override,
      ),
  ).length;
  const minutes = activeLessons.reduce(
    (total, entry) => total + entryDurationMinutes(entry),
    0,
  );

  return {
    teachingPeriods: activeLessons.length,
    minutes,
    hoursLabel: formatDuration(minutes),
    classes: new Set(
      activeLessons.map(entry => entry.class_id).filter(id => id != null),
    ).size,
    subjects: new Set(
      activeLessons.map(entry => entry.subject_id).filter(id => id != null),
    ).size,
    periodRows: allPeriodIds.size,
    teachingDays,
    freePeriods,
    daily,
  };
}

export function buildTeacherSubjectBreakdown(
  entries: TeacherTimetableEntry[],
  subjectName: (id: number | null | undefined) => string,
): TeacherBreakdownItem[] {
  const map = new Map<string, TeacherBreakdownItem>();
  entries.forEach(entry => {
    if (entry.subject_id == null || entry.is_active_on_date === false) return;
    const key = String(entry.subject_id);
    const existing = map.get(key) || {
      id: key,
      name: subjectName(entry.subject_id),
      periods: 0,
      minutes: 0,
    };
    existing.periods += 1;
    existing.minutes += entryDurationMinutes(entry);
    map.set(key, existing);
  });
  return [...map.values()].sort((a, b) => b.periods - a.periods);
}

export function buildTeacherClassBreakdown(
  entries: TeacherTimetableEntry[],
  className: (entry: TeacherTimetableEntry) => string,
): TeacherBreakdownItem[] {
  const map = new Map<string, TeacherBreakdownItem>();
  entries.forEach(entry => {
    if (entry.subject_id == null || entry.is_active_on_date === false) return;
    const key = entry.class_id != null ? String(entry.class_id) : 'unassigned';
    const existing = map.get(key) || {
      id: key,
      name: className(entry),
      periods: 0,
      minutes: 0,
    };
    existing.periods += 1;
    existing.minutes += entryDurationMinutes(entry);
    map.set(key, existing);
  });
  return [...map.values()].sort((a, b) => b.periods - a.periods);
}

/** Rounded shares that still add up to 100%. */
export function percentShares(
  items: Array<{periods: number}>,
  total: number,
): number[] {
  if (!total) return items.map(() => 0);
  const raw = items.map(item => (item.periods / total) * 100);
  const shares = raw.map(Math.floor);
  let remainder = 100 - shares.reduce((sum, value) => sum + value, 0);
  const byFraction = raw
    .map((value, index) => ({index, fraction: value - Math.floor(value)}))
    .sort((a, b) => b.fraction - a.fraction);
  for (
    let step = 0;
    remainder > 0 && byFraction.length;
    step += 1
  ) {
    shares[byFraction[step % byFraction.length].index] += 1;
    remainder -= 1;
  }
  return shares;
}

export function workingDaysLabel(
  days:
    | Array<{
        day_of_week?: string | null;
        is_school_day?: boolean | null;
        entries?: unknown[] | null;
      }>
    | null
    | undefined,
): string {
  const source = (Array.isArray(days) ? days : []).filter(
    day => day && day.is_school_day !== false,
  );
  const scheduled = source.filter(day => (day.entries || []).length > 0);
  const active = (scheduled.length ? scheduled : source).map(
    day => day.day_of_week,
  );
  const names = TIMETABLE_DAYS.filter(day => active.includes(day));
  if (!names.length) return '—';
  const weekdays: TimetableDayCode[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  if (
    weekdays.every(day => names.includes(day)) &&
    !names.includes('Sat') &&
    !names.includes('Sun')
  ) {
    return 'Mon – Fri';
  }
  if (
    weekdays.every(day => names.includes(day)) &&
    names.includes('Sat') &&
    !names.includes('Sun')
  ) {
    return 'Mon – Sat';
  }
  if (names.length === 1) return DAY_FULL_NAMES[names[0]] || names[0];
  return `${names[0]} – ${names[names.length - 1]}`;
}

export function periodDurationLabel(
  periods: Period[] | null | undefined,
): string {
  const minutes = (Array.isArray(periods) ? periods : [])
    .map(period => {
      const [start = '', end = ''] = String(period?.period_time || '').split(
        ' - ',
      );
      return entryDurationMinutes({
        period_start_time: toTimeInput(start),
        period_end_time: toTimeInput(end),
      });
    })
    .filter(value => value > 0)
    .sort((a, b) => a - b);
  if (!minutes.length) return '—';
  return `${minutes[Math.floor(minutes.length / 2)]} min`;
}

/** Build the daily timeline for the teacher "Daily Schedule" tab. */
export function buildTeacherTimeline(
  dayData: TeacherTimetableDay | null | undefined,
  rows: TeacherPeriodRow[],
  now: Date = new Date(),
): TeacherTimelineItem[] {
  if (!dayData) return [];
  const byPeriod = new Map<string, TeacherTimetableEntry>();
  (dayData.entries || []).forEach(entry => {
    if (entry?.period_id != null) byPeriod.set(String(entry.period_id), entry);
  });
  const closedDay =
    Boolean(dayData.is_holiday) || dayData.is_school_day === false;
  return rows.map(row => {
    const rawEntry = byPeriod.get(String(row.period_id)) || null;
    const [start, end] = resolveTeacherEntryTimes(rawEntry, row);
    const entry =
      rawEntry && (start || end)
        ? {
            ...rawEntry,
            period_start_time: start || rawEntry.period_start_time,
            period_end_time: end || rawEntry.period_end_time,
          }
        : rawEntry;
    const preservesOverride = Boolean(
      entry?.is_holiday_override && entry?.is_active_on_date !== false,
    );
    const status =
      closedDay && !preservesOverride
        ? 'Holiday'
        : teacherEntryStatus(entry, now);
    return {row, entry, status};
  });
}

export interface TeacherDailyCounts {
  scheduled: number;
  current: number;
  upcoming: number;
  earlier: number;
  free: number;
}

export function teacherDailyCounts(
  timeline: TeacherTimelineItem[],
): TeacherDailyCounts {
  const countStatus = (status: TimetableStatus) =>
    timeline.filter(item => item.status === status).length;
  return {
    scheduled: timeline.filter(item => item.entry).length,
    current: countStatus('Current'),
    upcoming: countStatus('Upcoming'),
    earlier: countStatus('Earlier'),
    free: countStatus('Free'),
  };
}

/** Classes the teacher owns as class teacher or through a subject assignment. */
export function teacherOwnedClassIds(
  responsibilities: TeacherResponsibilities | null | undefined,
): Set<number> {
  const ids = new Set<number>();
  (responsibilities?.class_teacher_classes ?? []).forEach(item => {
    if (item?.class_id != null) ids.add(item.class_id);
  });
  (responsibilities?.subject_assignments ?? []).forEach(item => {
    if (item?.class_id != null) ids.add(item.class_id);
  });
  return ids;
}

export function buildTeacherClassOptions(
  classes: SchoolClass[],
  ownedIds: Set<number>,
): TeacherClassOption[] {
  return classes
    .filter(item => item && item.class_id != null)
    .map(item => ({class_id: item.class_id, owns: ownedIds.has(item.class_id)}));
}

// ---- Admin helpers ----------------------------------------------------------

/** `"P4 (4th Period)"` — descriptive enough to match the design reference. */
export function ordinalPeriodLabel(
  periodNo: number | null | undefined,
): string {
  const number = Number(periodNo);
  if (!Number.isInteger(number) || number <= 0) return '';
  const remainder = number % 100;
  const suffix =
    remainder >= 11 && remainder <= 13
      ? 'th'
      : {1: 'st', 2: 'nd', 3: 'rd'}[number % 10] || 'th';
  return `P${number} (${number}${suffix} Period)`;
}

export function shortClock(value: string | null | undefined): string {
  const text = String(value || '');
  return /^\d{2}:\d{2}/.test(text)
    ? text.slice(0, 5).replace(/^0/, '')
    : text;
}

export function cellRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const left = shortClock(toTimeInput(start) || start || '');
  const right = shortClock(toTimeInput(end) || end || '');
  return left && right ? `${left} – ${right}` : left || right || '';
}

export function periodRange(
  periodTime: string | null | undefined,
): [string, string] {
  const [start = '', end = ''] = String(periodTime || '').split(' - ');
  return [toTimeInput(start), toTimeInput(end)];
}

/** `"11:00 AM - 11:30 AM"` -> `"11:00 AM – 11:30 AM"`. */
export function formatPeriodRange(
  periodTime: string | null | undefined,
): string {
  const [start, end] = periodRange(periodTime);
  if (start && end) return `${displayTime(start)} – ${displayTime(end)}`;
  return String(periodTime || '').replace(' - ', ' – ');
}

export function breakLengthMinutes(
  periodTime: string | null | undefined,
): number {
  const [start, end] = periodRange(periodTime);
  if (!start || !end) return 0;
  const toMinutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  return toMinutes(end) - toMinutes(start);
}

export function breakLabel(periodTime: string | null | undefined): string {
  const minutes = breakLengthMinutes(periodTime);
  const kind = minutes > 0 && minutes <= 30 ? 'Short Break' : 'Break';
  return `${kind} (${formatPeriodRange(periodTime)})`;
}

/** Numeric collation keeps Grade 2 before Grade 10. */
export function compareClassNames(
  a: {name?: string | null},
  b: {name?: string | null},
): number {
  return String(a.name || '').localeCompare(String(b.name || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function filterClassesByName<T extends {name?: string | null}>(
  classes: T[],
  search: string,
): T[] {
  const query = String(search || '')
    .trim()
    .toLowerCase();
  const items = [...(classes || [])].sort(compareClassNames);
  if (!query) return items;
  return items.filter(item =>
    String(item.name || '')
      .toLowerCase()
      .includes(query),
  );
}

export function buildAdminPeriodRows(
  periods: Period[] | null | undefined,
  entries: TimetableEntry[] | null | undefined,
): AdminPeriodRow[] {
  const rows = new Map<string, AdminPeriodRow>();
  (periods || []).forEach(period => {
    rows.set(String(period.period_id), {
      period_id: period.period_id,
      period_no: period.period_no ?? null,
      period_time: period.period_time,
    });
  });
  // An entry can outlive a deleted/renamed period row; keep its slot visible
  // rather than quietly dropping a real lesson from the grid.
  (entries || []).forEach(entry => {
    const key = String(entry.period_id);
    if (rows.has(key)) return;
    const [start, end] = resolveEntryTimes(entry, new Map());
    rows.set(key, {
      period_id: entry.period_id,
      period_no: null,
      period_time:
        start && end
          ? `${displayTime(start)} - ${displayTime(end)}`
          : '',
    });
  });
  return [...rows.values()].sort(
    (a, b) =>
      (a.period_no ?? Number.MAX_SAFE_INTEGER) -
        (b.period_no ?? Number.MAX_SAFE_INTEGER) ||
      Number(a.period_id) - Number(b.period_id),
  );
}

export function buildEventDateMap(
  events: TimetableAcademicEvent[] | null | undefined,
): Map<string, TimetableAcademicEvent> {
  const map = new Map<string, TimetableAcademicEvent>();
  (events || []).forEach(event => {
    if (!event?.start_date || !event?.end_date) return;
    let cursor = parseIsoDate(event.start_date);
    const end = parseIsoDate(event.end_date);
    if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return;
    while (cursor <= end) {
      map.set(localDateKey(cursor), event);
      cursor = addDays(cursor, 1);
    }
  });
  return map;
}

export interface ClassTimetableRecord {
  classId: number;
  entries: TimetableEntry[];
}

/**
 * A period is a real break only when every class leaves it unassigned.
 * Looking across the loaded timetables stops one class's free slot from being
 * drawn as a school-wide break.
 */
export function globalBreakPeriodIds(
  classTimetables: ClassTimetableRecord[] | null | undefined,
): Set<string> {
  const state = new Map<string, {hasEntry: boolean; allEmpty: boolean}>();
  (classTimetables || []).forEach(record => {
    (record.entries || []).forEach(entry => {
      const key = String(entry.period_id);
      const current = state.get(key) || {hasEntry: false, allEmpty: true};
      current.hasEntry = true;
      if (entry.subject_id != null) current.allEmpty = false;
      state.set(key, current);
    });
  });
  return new Set(
    [...state.entries()]
      .filter(([, value]) => value.hasEntry && value.allEmpty)
      .map(([key]) => key),
  );
}

/** Breaks are not numbered as teaching periods, so the grid reads P1…P8. */
export function displayPeriodNumbers(
  periodRows: AdminPeriodRow[],
  breakPeriodIds: Set<string>,
): Map<string, number> {
  const map = new Map<string, number>();
  let count = 0;
  periodRows.forEach(row => {
    if (breakPeriodIds.has(String(row.period_id))) return;
    count += 1;
    map.set(String(row.period_id), count);
  });
  return map;
}

export interface TeacherBusySlot {
  entryId: number;
  start: string;
  end: string;
}

export function buildTeacherBusy(
  classTimetables: ClassTimetableRecord[] | null | undefined,
  periodById: Map<string, Period>,
): Map<string, TeacherBusySlot[]> {
  const map = new Map<string, TeacherBusySlot[]>();
  (classTimetables || []).forEach(record => {
    (record.entries || []).forEach(entry => {
      if (!entry.teacher_id) return;
      const [start, end] = resolveEntryTimes(entry, periodById);
      if (!start || !end) return;
      const key = `${entry.teacher_id}|${entry.day_of_week}`;
      const slots = map.get(key);
      const slot = {entryId: entry.entry_id, start, end};
      if (slots) slots.push(slot);
      else map.set(key, [slot]);
    });
  });
  return map;
}

export function isTeacherBusy(
  busy: Map<string, TeacherBusySlot[]>,
  teacherId: string | number | null | undefined,
  day: string | null | undefined,
  start: string | null | undefined,
  end: string | null | undefined,
  ignoreEntryId?: number | string | null,
): boolean {
  if (!teacherId || !day || !start || !end) return false;
  const startMinutes = minutesFromTime(toTimeInput(start));
  const endMinutes = minutesFromTime(toTimeInput(end));
  if (startMinutes == null || endMinutes == null || startMinutes >= endMinutes) {
    return false;
  }
  const slots = busy.get(`${teacherId}|${day}`) || [];
  return slots.some(slot => {
    if (String(slot.entryId) === String(ignoreEntryId || '')) return false;
    const slotStart = minutesFromTime(slot.start);
    const slotEnd = minutesFromTime(slot.end);
    if (slotStart == null || slotEnd == null) return false;
    return startMinutes < slotEnd && slotStart < endMinutes;
  });
}

export function findClassConflict(
  entries: TimetableEntry[] | null | undefined,
  day: string | null | undefined,
  start: string | null | undefined,
  end: string | null | undefined,
  ignoreEntryId: number | string | null | undefined,
  periodById: Map<string, Period>,
): TimetableEntry | null {
  if (!day || !start || !end) return null;
  const startMinutes = minutesFromTime(toTimeInput(start));
  const endMinutes = minutesFromTime(toTimeInput(end));
  if (startMinutes == null || endMinutes == null || startMinutes >= endMinutes) {
    return null;
  }
  for (const entry of entries || []) {
    if (entry.day_of_week !== day) continue;
    if (String(entry.entry_id) === String(ignoreEntryId ?? '')) continue;
    const [entryStart, entryEnd] = resolveEntryTimes(entry, periodById);
    const entryStartMinutes = minutesFromTime(entryStart);
    const entryEndMinutes = minutesFromTime(entryEnd);
    if (entryStartMinutes == null || entryEndMinutes == null) continue;
    if (startMinutes < entryEndMinutes && entryStartMinutes < endMinutes) {
      return entry;
    }
  }
  return null;
}

export function classConflictMessage(
  conflict: TimetableEntry,
  day: string,
  periodById: Map<string, Period>,
  subjectName: (id: number) => string,
): string {
  const [start, end] = resolveEntryTimes(conflict, periodById);
  return `This class already has ${
    conflict.subject_id ? subjectName(conflict.subject_id) : 'a period'
  } on ${day} from ${displayTime(start)} to ${displayTime(
    end,
  )}. Choose a different time.`;
}

export function teacherBusyMessage(
  teacherName: string,
  day: string,
): string {
  return `${teacherName} is already teaching another class at this time on ${day}. Choose a different teacher or time.`;
}

/** Build the edit draft for an existing grid cell entry. */
export function adminDraftFromEntry(
  entry: TimetableEntry,
  periodById: Map<string, Period>,
): AdminPeriodDraft {
  const [start, end] = resolveEntryTimes(entry, periodById);
  return {
    mode: 'edit',
    entryId: entry.entry_id,
    day: entry.day_of_week as TimetableDayCode,
    periodId: String(entry.period_id),
    start,
    end,
    subjectId: entry.subject_id != null ? String(entry.subject_id) : '',
    teacherId: entry.teacher_id != null ? String(entry.teacher_id) : '',
    isHolidayOverride: entry.is_holiday_override,
  };
}

/** Build the create draft for an empty grid cell. */
export function adminDraftForSlot(
  day: TimetableDayCode,
  row: AdminPeriodRow,
): AdminPeriodDraft {
  const [start, end] = periodRange(row.period_time);
  return {
    mode: 'create',
    entryId: null,
    day,
    periodId: String(row.period_id),
    start,
    end,
    subjectId: '',
    teacherId: '',
    isHolidayOverride: false,
  };
}

/** Build the "Add Period" draft from the last known period row. */
export function adminDraftForNewPeriod(
  periodRows: AdminPeriodRow[],
  day: TimetableDayCode = 'Mon',
): AdminPeriodDraft {
  const lastRow = periodRows[periodRows.length - 1];
  const [lastStart, lastEnd] = lastRow
    ? periodRange(lastRow.period_time)
    : ['09:00', '09:45'];
  const start = lastEnd || lastStart || '09:00';
  const end = addMinutesToTime(start, 45);
  return {
    mode: 'new',
    entryId: null,
    day,
    periodId: '',
    start,
    end: end || '09:45',
    subjectId: '',
    teacherId: '',
    isHolidayOverride: false,
  };
}

export interface AdminDraftValidationParams {
  classEntries: TimetableEntry[];
  periodById: Map<string, Period>;
  ignoreEntryId?: number | string | null;
}

/** Validate the admin period sheet's local rules before saving. */
export function validateAdminPeriodDraft(
  draft: AdminPeriodDraft,
  {
    classEntries,
    periodById,
    ignoreEntryId,
  }: AdminDraftValidationParams,
): AdminPeriodErrors {
  const errors: AdminPeriodErrors = {};
  if (!draft.day) errors.day = 'Choose a day';
  const timeError = timeRangeError(draft.start, draft.end);
  if (timeError) errors.time = timeError;
  if (draft.subjectId && !draft.teacherId) {
    errors.teacher = 'Choose a teacher for this lesson';
  }
  if (
    draft.day &&
    draft.start &&
    draft.end &&
    isValidTimeRange(draft.start, draft.end)
  ) {
    const conflict = findClassConflict(
      classEntries,
      draft.day,
      draft.start,
      draft.end,
      ignoreEntryId ?? draft.entryId,
      periodById,
    );
    if (conflict) errors.conflict = conflict;
  }
  return errors;
}

export function classScheduleSummary(
  periodCount: number,
  classEntries: TimetableEntry[] | null | undefined,
): {scheduled: number; empty: number} {
  const entries = classEntries || [];
  const scheduled = entries.length;
  const dayCount = entries.some(entry => entry.day_of_week === 'Sun') ? 7 : 6;
  const slots = periodCount * dayCount;
  return {scheduled, empty: Math.max(0, slots - scheduled)};
}

export interface AdminWeekOverviewRow {
  classId: number;
  name: string;
  teacher: string;
  scheduled: number;
  empty: number;
}

export interface AdminWeekOverview {
  classes: number;
  periodsPerDay: number;
  totalPeriods: number;
  scheduled: number;
  unassigned: number;
  rows: AdminWeekOverviewRow[];
}

export interface AdminWeekOverviewParams {
  classes: Array<
    SchoolClass & {class_teacher_staff_id?: number | null}
  >;
  entriesByClassId: Map<string, TimetableEntry[]>;
  periodCount: number;
  teacherNames: Map<string, string>;
}

/** School-wide admin overview built from the same per-class timetables. */
export function buildAdminWeekOverview({
  classes,
  entriesByClassId,
  periodCount,
  teacherNames,
}: AdminWeekOverviewParams): AdminWeekOverview {
  const rows = [...(classes || [])]
    .sort(compareClassNames)
    .map(item => {
      const classEntries = entriesByClassId.get(String(item.class_id)) || [];
      const counts = classScheduleSummary(periodCount, classEntries);
      return {
        classId: item.class_id,
        name: item.name,
        teacher:
          item.class_teacher_staff_id != null
            ? teacherNames.get(String(item.class_teacher_staff_id)) || ''
            : '',
        ...counts,
      };
    });
  const scheduled = rows.reduce((total, row) => total + row.scheduled, 0);
  const slots = rows.reduce(
    (total, row) => total + row.scheduled + row.empty,
    0,
  );
  return {
    classes: rows.length,
    periodsPerDay: periodCount,
    totalPeriods: slots,
    scheduled,
    unassigned: Math.max(0, slots - scheduled),
    rows,
  };
}

/** Subjects that actually appear in the loaded timetables keep their legend chip. */
export function legendSubjectsFor(
  subjects: Subject[] | null | undefined,
  classTimetables: ClassTimetableRecord[] | null | undefined,
): Subject[] {
  const ids = new Set<number>();
  (classTimetables || []).forEach(record => {
    (record.entries || []).forEach(entry => {
      if (entry.subject_id != null) ids.add(entry.subject_id);
    });
  });
  return (subjects || [])
    .filter(subject => ids.has(subject.subject_id))
    .sort((a, b) => a.subject_id - b.subject_id);
}

/** Active subjects plus any retired subject already assigned in this class. */
export function adminSubjectOptions(
  subjects: Subject[] | null | undefined,
  entries: TimetableEntry[] | null | undefined,
): Subject[] {
  const assigned = new Set(
    (entries || [])
      .map(entry => entry.subject_id)
      .filter((id): id is number => id != null),
  );
  return (subjects || [])
    .filter(
      subject =>
        subject.is_active !== false || assigned.has(subject.subject_id),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}
