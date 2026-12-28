/**
 * Timetable contracts mirroring `schoolers_backend/services/timetable_service`
 * plus the supporting academics/people reads used by the three role screens.
 */

export type TimetableDayCode =
  | 'Mon'
  | 'Tue'
  | 'Wed'
  | 'Thu'
  | 'Fri'
  | 'Sat'
  | 'Sun';

export type TimetableDayName =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

/** Recurring weekday row returned by `GET /timetable/class/{id}` and week reads. */
export interface TimetableEntry {
  entry_id: number;
  school_id: number;
  class_id: number;
  day_of_week: TimetableDayCode | string;
  period_id: number;
  period_start_time: string | null; // HH:MM:SS
  period_end_time: string | null; // HH:MM:SS
  subject_id: number | null;
  teacher_id: number | null;
  created_on: string | null;
  created_by: number | null;
  is_holiday_override: boolean;
}

export interface TimetableDay {
  day_of_week: TimetableDayCode | string;
  date: string; // YYYY-MM-DD
  is_holiday: boolean;
  is_school_day: boolean;
  holiday_name: string | null;
  entries: TimetableEntry[];
}

export interface TimetableWeek {
  class_id: number;
  school_id: number;
  week_start: string; // YYYY-MM-DD
  week_end: string; // YYYY-MM-DD
  days: TimetableDay[];
}

export interface TimetableAcademicEvent {
  event_id: number;
  title: string;
  event_type: string;
  start_date: string;
  end_date: string;
}

/** Effective schedule for one date, with closures resolved server-side. */
export interface TimetableDateRead {
  class_id: number;
  school_id: number;
  date: string;
  day_of_week: TimetableDayCode | string;
  is_holiday: boolean;
  is_school_day: boolean;
  holiday_name: string | null;
  academic_events: TimetableAcademicEvent[];
  regular_entries: TimetableEntry[];
  active_entries: TimetableEntry[];
}

/** A teacher's own slot enriched with joined display names and resolved date. */
export interface TeacherTimetableEntry {
  entry_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  subject_id: number | null;
  subject_name: string | null;
  teacher_id: number | null;
  teacher_name: string | null;
  period_id: number;
  period_no: number | null;
  period_start_time: string | null;
  period_end_time: string | null;
  day_of_week: TimetableDayCode | string;
  date: string;
  is_holiday_override: boolean;
  is_active_on_date: boolean;
}

export interface TeacherTimetableDay {
  school_id: number;
  staff_id: number;
  day_of_week: TimetableDayCode | string;
  date: string;
  is_holiday: boolean;
  is_school_day: boolean;
  holiday_name: string | null;
  academic_events: TimetableAcademicEvent[];
  entries: TeacherTimetableEntry[];
}

export interface TeacherTimetableWeek {
  school_id: number;
  staff_id: number;
  week_start: string;
  week_end: string;
  days: TeacherTimetableDay[];
}

export interface TimetableCreatePeriodPayload {
  period_time: string;
  subject_id: number | null;
  teacher_id: number | null;
  day_of_week: TimetableDayCode | string | null;
  period_id?: number;
}

export interface TimetableEntryUpdatePayload {
  subject_id?: number | null;
  teacher_id?: number | null;
  period_start_time?: string | null;
  period_end_time?: string | null;
  is_holiday_override?: boolean;
}

export interface TimetableClearResult {
  class_id: number;
  deleted: number;
}

export interface TimetableCopyResult {
  class_id: number;
  source_class_id: number;
  copied: number;
  skipped_existing: number;
  skipped_conflicts: number;
  teacher_cleared: number;
}

export interface TimetableDeleteResult {
  entry_id: number;
  deleted: boolean;
}

/** Supporting reads (academics / people). */

export interface AcademicYear {
  year_id: number;
  school_id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  is_founding: boolean;
}

export interface ParentChild {
  student_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  admission_no: string;
  name: string;
  photo_url: string | null;
}

export interface SchoolClass {
  class_id: number;
  school_id: number;
  name: string;
  class_teacher_staff_id: number | null;
  class_teacher_id: number | null;
  student_count: number;
}

export interface Subject {
  subject_id: number;
  school_id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  classes_assigned: number;
}

export interface Period {
  period_id: number;
  period_no: number;
  period_time: string; // "9:00 AM - 9:45 AM"
  period_start_time: string | null;
  period_end_time: string | null;
}

export interface Teacher {
  teacher_id: number;
  staff_id: number;
  school_id: number;
  name: string;
  role: string;
  role_title: string | null;
  person_type: string;
  is_active: boolean;
}

export interface TeacherResponsibilities {
  staff_id: number | null;
  class_teacher_classes: {class_id: number}[];
  subject_assignments: {class_id: number}[];
  permissions: string[];
}

/** Normalized Monday-first week column used by grids and builders. */
export interface WeekColumn<TEntry = TimetableEntry> {
  day: TimetableDayCode;
  date: string;
  isHoliday: boolean;
  holidayName: string | null;
  entries: TEntry[];
}

/** Parent lesson resolved from a class week response. */
export interface ParentLesson {
  key: string;
  entry: TimetableEntry;
  day: TimetableDayCode;
  dayIndex: number;
  date: string;
  periodId: string;
  start: string;
  end: string;
  startMinutes: number;
  endMinutes: number;
  baseStart: string | null;
  baseEnd: string | null;
  isHolidayOverride: boolean;
  subject: string;
  subjectId: number | null;
  teacher: string;
}

export interface ParentLessonBounds {
  total: number;
  completed: number;
  completionPercent: number;
  next: ParentLesson | null;
  schoolStart: string | null;
  schoolEnd: string | null;
  breaks: {key: string; start: string; end: string}[];
  scope: 'Today' | 'This week';
}

export interface ParentUpdateItem {
  key: string;
  type: 'moved' | 'unassigned';
  title: string;
  detail: string;
  date: string;
}

export interface ParentUpcomingItem {
  key: string;
  subject: string;
  subjectId: number | null;
  day: string;
  time: string;
  teacher: string;
}

export interface ParentPeriodRow {
  id: string;
  start: string;
  end: string;
  startMinutes: number | null;
  timeLabel: string;
  no: number;
  isBreak: boolean;
}

export type TimetableStatus =
  | 'Current'
  | 'Holiday'
  | 'Free'
  | 'Earlier'
  | 'Upcoming'
  | 'Scheduled';

export interface TeacherPeriodRow {
  period_id: number;
  period_no: number | null;
  period_time: string;
}

export interface TeacherWorkloadDay {
  day: string;
  date: string;
  isHoliday: boolean;
  periods: number;
}

export interface TeacherWorkload {
  teachingPeriods: number;
  minutes: number;
  hoursLabel: string;
  classes: number;
  subjects: number;
  periodRows: number;
  teachingDays: number;
  freePeriods: number;
  daily: TeacherWorkloadDay[];
}

export interface TeacherBreakdownItem {
  id: string;
  name: string;
  periods: number;
  minutes: number;
}

export interface TeacherTimelineItem {
  row: TeacherPeriodRow;
  entry: TeacherTimetableEntry | null;
  status: TimetableStatus;
}

export interface TeacherClassOption {
  class_id: number;
  owns: boolean;
}

/** Admin period-sheet draft and validation model. */
export type AdminPeriodMode = 'create' | 'edit' | 'new';

export interface AdminPeriodDraft {
  mode: AdminPeriodMode;
  entryId: number | null;
  day: TimetableDayCode | '';
  periodId: string;
  start: string;
  end: string;
  subjectId: string;
  teacherId: string;
  isHolidayOverride: boolean;
}

export interface AdminPeriodErrors {
  day?: string;
  time?: string;
  teacher?: string;
  conflict?: TimetableEntry;
}

export interface AdminPeriodRow {
  period_id: number;
  period_no: number | null;
  period_time: string;
}
