/**
 * Parent attendance (read-only history)
 */

export interface ParentAttendanceRecord {
  attendance_id: number;
  student_id: number;
  class_id: number;
  date: string; // YYYY-MM-DD
  status: 'Present' | 'Absent';
  check_in: string | null; // HH:MM
  check_out: string | null; // HH:MM
  remarks: string | null;
  recorded_by: string | null;
  recorded_by_name: string | null;
}

export interface ParentAttendanceListResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: ParentAttendanceRecord[];
}

export interface ParentAttendanceFilters {
  student_id?: number;
  date_from?: string; // YYYY-MM-DD
  date_to?: string; // YYYY-MM-DD
  status?: 'Present' | 'Absent' | 'all';
  sort?: 'newest' | 'oldest';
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
  accounted: number;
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
  status: 'Present' | 'Absent' | 'Unmarked';
  workflow_status: WorkflowStatus;
  marked_by: number | null;
  session_id: number | null;
  date: string; // YYYY-MM-DD
  attendance_id?: number;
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
  date: string; // YYYY-MM-DD
  requested_status: 'Present' | 'Absent';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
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
  status: 'Present' | 'Absent' | 'On leave' | 'Half day';
  check_in: string | null; // HH:MM
  check_out: string | null; // HH:MM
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