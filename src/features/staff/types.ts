/**
 * Staff management contracts mirroring
 * `schoolers_backend/services/people_service/schemas.py` and the web
 * `api/people.js` staff wrappers. Legacy field names read defensively by the
 * web page are kept optional so normalization can apply the same fallbacks.
 */

import type {StaffAttendanceRecord} from '@/features/attendance/types';

export type {StaffAttendanceRecord};

export type StaffRoleCategory =
  | 'Teacher'
  | 'Pilot'
  | 'Sub-Admin'
  | 'Other staff';

export interface StaffRead {
  staff_id: number;
  school_id: number;
  name: string;
  role: string;
  role_title?: string | null;
  person_type: string;
  phone?: string | null;
  email?: string | null;
  date_of_birth?: string | null;
  date_of_joining?: string | null;
  marital_status?: string | null;
  gender?: string | null;
  present_address?: string | null;
  permanent_address?: string | null;
  aadhaar_card?: string | null;
  emergency_number?: string | null;
  driving_license?: string | null;
  is_active: boolean;
  // Legacy/alternate fields accepted by the web normalization helpers.
  id?: number;
  email_id?: string | null;
  dob?: string | null;
  joining_date?: string | null;
  current_address?: string | null;
  dl_number?: string | null;
  emergency_contact?: string | null;
  emergency_contact_number?: string | null;
  aadhaar_number?: string | null;
  aadhaar_card_number?: string | null;
}

export interface NormalizedStaff extends StaffRead {
  role_title: string;
  role_category: StaffRoleCategory;
  custom_role_title: string;
  email: string;
  date_of_birth: string;
  date_of_joining: string;
  marital_status: string;
  driving_license: string;
  gender: string;
  emergency_contact: string;
  aadhaar_number: string;
}

export interface StaffPayload {
  name: string;
  role: string;
  phone: string;
  email: string;
  date_of_birth: string;
  date_of_joining: string | null;
  marital_status: string;
  gender: string;
  present_address: string;
  permanent_address: string;
  aadhaar_card: string;
  emergency_number: string;
  driving_license: string | null;
}

export type StaffCreatePayload = StaffPayload;
export type StaffUpdatePayload = StaffPayload;

export interface StaffDraft {
  name: string;
  roleCategory: string;
  customRoleTitle: string;
  drivingLicense: string;
  phone: string;
  email: string;
  dateOfBirth: string;
  dateOfJoining: string;
  maritalStatus: string;
  gender: string;
  presentAddress: string;
  permanentAddress: string;
  aadhaarNumber: string;
  emergencyContact: string;
}

export type StaffDraftField = keyof StaffDraft;

export interface StaffDraftErrors {
  name?: string;
  roleCategory?: string;
  customRoleTitle?: string;
  drivingLicense?: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
  dateOfJoining?: string;
  maritalStatus?: string;
  gender?: string;
  aadhaarNumber?: string;
  presentAddress?: string;
  permanentAddress?: string;
  emergencyContact?: string;
}

export interface StaffFilters {
  search: string;
  role: string;
  attendance: string;
  date: string;
}
