/**
 * Academics contracts mirroring `schoolers_backend/services/academics_service`
 * plus the supporting people reads used by the admin screens.
 */

/** Active class returned by `GET /classes` (is_active=true only). */
export interface SchoolClass {
  class_id: number;
  school_id: number;
  name: string;
  class_teacher_staff_id: number | null;
  class_teacher_id: number | null;
  student_count: number;
}

export interface ClassCreatePayload {
  name: string;
  class_teacher_staff_id?: number | null;
}

export interface ClassUpdatePayload {
  name?: string;
  class_teacher_staff_id?: number | null;
  student_count?: number;
}

/** Subject catalog entry returned by `GET /subjects`. */
export interface Subject {
  subject_id: number;
  school_id: number;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  classes_assigned: number;
}

export interface SubjectCreatePayload {
  name: string;
  code?: string;
  description?: string;
}

export interface SubjectUpdatePayload {
  name?: string;
  code?: string;
  description?: string;
}

/** Single-row holiday (one per calendar day). */
export interface Holiday {
  holiday_id: number;
  school_id: number;
  occasion: string;
  holiday_date: string; // YYYY-MM-DD
  category: string | null;
  description: string | null;
}

/** A grouped holiday span (consecutive days sharing an occasion). */
export interface HolidayGroup {
  occasion: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  category: string;
  description: string;
  anchor_id: number; // first day's holiday_id
  ids: number[];
  days: number;
}

/** Conflict response from `GET /holidays/conflicts`. */
export interface HolidayConflicts {
  start_date: string;
  end_date: string;
  holidays: HolidayConflictItem[];
  academic_events: AcademicEventConflict[];
  examination_sessions: ExaminationSessionConflict[];
}

interface HolidayConflictItem {
  holiday_id: number;
  occasion: string;
  start_date: string;
  end_date: string;
  category: string | null;
}

interface AcademicEventConflict {
  event_id: number;
  title: string;
  event_type: string;
  start_date: string;
  end_date: string;
}

interface ExaminationSessionConflict {
  session_id: number;
  examination: string;
  class_name: string;
  subject_name: string;
  date: string;
  start_time: string;
  end_time: string;
}

export interface HolidayCreatePayload {
  occasion: string;
  holiday_date: string;
  end_date: string;
  category: string;
  description?: string;
}

export interface HolidayUpdatePayload {
  occasion?: string;
  holiday_date?: string;
  end_date?: string;
  category?: string;
  description?: string;
}

/** Class-subject offering returned by `GET /classes/{id}/subjects`. */
export interface ClassSubject {
  class_id: number;
  subject_id: number;
  subject_name: string;
  is_required: boolean;
}

/** Paginated student list from `GET /students?class_id=...`. */
export interface StudentsPage {
  students: StudentRead[];
  total: number;
  page: number;
  page_size: number;
}

export interface StudentRead {
  student_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  admission_no: string;
  roll_number: string | null;
  name: string;
  date_of_birth: string | null;
  gender: string | null;
  photo_url: string | null;
  present_today: boolean;
  attendance_status: string | null;
  parent_name: string | null;
  parent_phone: string | null;
}

/** Teacher for class-teacher assignment, from `GET /teachers`. */
export interface TeacherRead {
  teacher_id: number;
  staff_id: number;
  school_id: number;
  name: string;
  role: string;
  role_title: string | null;
  person_type: string;
  is_active: boolean;
}

/** Academic year for the holiday year selector. */
export interface AcademicYear {
  year_id: number;
  school_id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  is_founding: boolean;
}

/** Academic period (term/semester) scoped to one academic year. */
export interface AcademicPeriod {
  period_id: number;
  year_id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

/** School-scoped examination type from `GET /examination-types`. */
export interface ExaminationType {
  type_id: number;
  school_id: number;
  name: string;
  description: string | null;
  default_max_marks: number | null;
  is_active: boolean;
}

/** One grade band from `GET /grade-scales/{scale_id}/levels`. */
export interface GradeLevel {
  level_id: number;
  scale_id: number;
  label: string;
  rank: number | null;
  min_score: number | null;
  max_score: number | null;
  description: string | null;
  grade_point: number | null;
  remark: string | null;
}
