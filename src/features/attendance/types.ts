/**
 * Attendance types mirroring the backend contracts in
 * `schoolers_backend/services/attendance_service/schemas.py` and the supporting
 * read endpoints used by the attendance screens.
 */

/**
 * Student attendance (parent history / teacher read)
 */

export type StudentAttendanceStatus = 'Present' | 'Absent' | 'Half day' | 'On leave';

export interface ParentAttendanceRecord {
  attendance_id: number;
  student_id: number;
  class_id: number;
  date: string; // YYYY-MM-DD
  status: string;
}

export interface ParentAttendanceFilters {
  student_id: number;
  date_from?: string; // YYYY-MM-DD
  date_to?: string; // YYYY-MM-DD
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  half_days: number;
  leave_days: number;
  accounted_days: number;
  working_days: number;
  remaining_days: number;
  percentage: number | null;
}

export interface MonthlyAttendanceSummary {
  key: string; // YYYY-MM
  label: string; // "Jan 2025"
  full_label: string; // "January 2025"
  present: number;
  absent: number;
  half_days: number;
  leave_days: number;
  accounted_days: number;
  working_days: number;
  percentage: number | null;
}

/**
 * Teacher attendance (workflow)
 */

export type WorkflowStatus = 'draft' | 'unmarked' | 'submitted' | 'locked';

export interface AttendanceSheetRow {
  student_id: number;
  student_name: string;
  roll_number: string | null;
  admission_no: string | null;
  status: string;
  workflow_status: WorkflowStatus;
  marked_by: number | null;
  session_id: number | null;
  date: string; // YYYY-MM-DD
}

export interface AttendanceSessionCreate {
  class_id: number;
  date: string; // YYYY-MM-DD
  subject_id: number | null;
  entries: {
    student_id: number;
    status: 'Present' | 'Absent' | 'Unmarked';
  }[];
}

export interface AttendanceSessionResponse {
  session_id: number;
  workflow_status: WorkflowStatus;
  rows: AttendanceSheetRow[];
}

export interface ClassAttendanceSummary {
  class_id: number;
  date: string; // YYYY-MM-DD
  present: number;
  absent: number;
  total: number;
}

export interface AttendanceHistoryRecord {
  history_id: number;
  attendance_id: number;
  student_id: number;
  class_id: number;
  date: string; // YYYY-MM-DD
  old_status: string | null;
  new_status: string;
  changed_by: number | null;
  reason: string | null;
  created_at: string | null; // ISO
}

export interface AttendanceRangeStudent {
  student_id: number;
  student_name: string;
  roll_number: string | null;
  admission_no: string | null;
  photo_url: string | null;
  present: number;
  absent: number;
  unmarked_days: number;
  marked_days: number;
  percentage: number;
}

export interface AttendanceRangeRead {
  class_id: number;
  date_from: string; // YYYY-MM-DD
  date_to: string; // YYYY-MM-DD
  present: number;
  absent: number;
  marked_days: number;
  students: AttendanceRangeStudent[];
}

export interface AttendanceCorrectionRequest {
  request_id: number;
  attendance_id: number;
  student_id: number;
  date: string | null; // YYYY-MM-DD
  requested_status: 'Present' | 'Absent';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'pending' | 'approved' | 'rejected';
  requested_by: number;
  decided_by: number | null;
  decision_note: string | null;
  created_at: string;
}

export interface AttendanceCorrectionCreate {
  attendance_id: number;
  requested_status: 'Present' | 'Absent';
  reason: string;
}

export interface AttendanceCorrectionDecision {
  approve: boolean;
  decision_note: string | null;
}

/**
 * Staff attendance (admin)
 */

export interface StaffAttendanceRecord {
  attendance_id: number;
  school_id: number;
  staff_id: number;
  staff_name: string | null;
  person_type: string | null;
  date: string; // YYYY-MM-DD
  status: string;
  check_in: string | null; // HH:MM:SS
  check_out: string | null; // HH:MM:SS
  remarks: string | null;
}

export interface StaffAttendanceMarkOne {
  staff_id: number;
  status: 'Present' | 'Absent' | 'On leave' | 'Half day';
  check_in: string | null;
  check_out: string | null;
  remarks: string | null;
}

export interface StaffAttendanceMarkBulk {
  date: string; // YYYY-MM-DD
  entries: StaffAttendanceMarkOne[];
}

/**
 * Supporting read models (academics / people / leave)
 */

export interface AcademicYear {
  year_id: number;
  school_id: number;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  is_active: boolean;
  is_founding: boolean;
}

export interface Holiday {
  holiday_id: number;
  school_id: number;
  occasion: string;
  holiday_date: string; // YYYY-MM-DD
  category: string | null;
  description: string | null;
}

export interface LeaveRequest {
  leave_id: number;
  school_id: number;
  requester_type: string;
  requester_name: string;
  student_id: number | null;
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  reason: string | null;
  leave_type: string | null;
  status: string;
}

export interface ClassRecord {
  class_id: number;
  school_id: number;
  name: string;
  class_teacher_staff_id: number | null;
  class_teacher_id: number | null;
  student_count: number;
}

export interface ClassStudent {
  student_id: number;
  name: string;
  admission_no: string;
  roll_number: string | null;
  class_id: number;
  class_name: string | null;
  photo_url: string | null;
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

export interface TeacherResponsibilities {
  staff_id: number | null;
  class_teacher_classes: {class_id: number}[];
  subject_assignments: {class_id: number}[];
  permissions: string[];
}

export interface StaffRecord {
  staff_id: number;
  school_id: number;
  name: string;
  role: string;
  role_title: string | null;
  person_type: string;
  is_active: boolean;
}
