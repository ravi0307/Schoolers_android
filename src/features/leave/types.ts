/**
 * Parent leave contracts mirroring `schoolers_backend/services/leave_service`
 * plus the supporting reads (children, academic years, holidays) used by the
 * leave screen.
 */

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
  attachment_url: string | null;
  status: string; // Pending | Approved | Rejected | Cancelled
  created_at: string | null; // ISO datetime
  reviewed_at: string | null; // ISO datetime
  reviewed_by: string | null;
  review_remark: string | null;
}

export interface LeaveRequestCreate {
  requester_type: 'Student' | string;
  requester_name: string;
  student_id?: number | null;
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  reason?: string | null;
  leave_type?: string | null;
  attachment_url?: string | null;
}

export interface LeaveRequestReview {
  remark?: string | null;
}

export type LeaveDecisionAction = 'Approved' | 'Rejected';

export interface ParentChild {
  student_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  admission_no: string;
  name: string;
  photo_url: string | null;
}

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

export interface LeaveYearOption {
  id: string;
  label: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
}

export interface LeaveActivityEvent {
  id: string;
  kind: 'submitted' | 'approved' | 'rejected';
  title: string;
  description: string;
  at: string; // ISO datetime
  remark: string | null;
}

export interface LeaveFormDraft {
  studentId: number | null;
  leaveType: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export type LeaveFormErrors = Partial<Record<keyof LeaveFormDraft, string>>;
