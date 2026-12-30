/**
 * Student management contracts mirroring
 * `schoolers_backend/services/people_service/schemas.py` and the web
 * `api/people.js` student wrappers.
 */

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
  aadhaar_number: string | null;
  birth_certificate_number: string | null;
  documents: string[] | null;
  present_today: boolean;
  attendance_status: string | null;
  parent_id: number | null;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  parent_address: string | null;
  parent_emergency_number: string | null;
  /**
   * Optional fields the web UI reads defensively. The current backend
   * `StudentRead` response model does not include them, so callers must keep
   * the web fallbacks (`is_active !== false`, `admission_date ?? null`).
   */
  is_active?: boolean | null;
  admission_date?: string | null;
}

export interface StudentsPage {
  students: StudentRead[];
  total: number;
  page: number;
  page_size: number;
}

export interface StudentsSummary {
  total_students: number;
  active_students: number;
  present_today: number;
  absent_today: number;
  not_marked_today: number;
}

export interface StudentListParams {
  search?: string;
  class_id?: number;
  attendance_date?: string;
  include_inactive?: boolean;
}

export interface StudentCreatePayload {
  name: string;
  class_id: number;
  date_of_birth?: string | null;
  gender?: string | null;
  photo_url?: string | null;
  aadhaar_number?: string | null;
  birth_certificate_number?: string | null;
  documents?: string[] | null;
  parent_name?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  parent_address?: string | null;
  parent_emergency_number?: string | null;
}

export type StudentUpdatePayload = Partial<StudentCreatePayload>;

export interface StudentDraft {
  name: string;
  classId: string;
  dateOfBirth: string;
  gender: string;
  photoUrl: string;
  aadhaarNumber: string;
  birthCertificateNumber: string;
  documents: string[];
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  parentAddress: string;
  parentEmergencyNumber: string;
}

export type StudentDraftField = keyof StudentDraft;

export interface StudentDraftErrors {
  name?: string;
  classId?: string;
  dateOfBirth?: string;
  parentEmail?: string;
  parentPhone?: string;
  parentEmergencyNumber?: string;
  aadhaarNumber?: string;
}

export type StudentStatusFilter = 'all' | 'active' | 'inactive';
export type StudentSortField =
  | 'name'
  | 'roll_number'
  | 'class'
  | 'gender'
  | 'status';
export type StudentSortDirection = 'asc' | 'desc';
