/**
 * Pure validation, filtering, sorting and payload helpers for the admin
 * Students module. Ported from `schoolers_frontend/src/pages/admin/AdminStudents.jsx`,
 * `StudentAddDrawer.jsx`, `StudentEditDrawer.jsx` and `utils/validation.js`.
 */

import {formatDate, todayIso} from '@/shared/format';
import type {
  StudentCreatePayload,
  StudentDraft,
  StudentDraftErrors,
  StudentRead,
  StudentSortDirection,
  StudentSortField,
  StudentStatusFilter,
  StudentUpdatePayload,
} from './types';

export const STUDENT_STATUS_OPTIONS: Array<{
  value: StudentStatusFilter;
  label: string;
}> = [
  {value: 'all', label: 'All Status'},
  {value: 'active', label: 'Active'},
  {value: 'inactive', label: 'Inactive'},
];

export const STUDENT_GENDER_OPTIONS = [
  {value: '', label: 'All Genders'},
  {value: 'Male', label: 'Male'},
  {value: 'Female', label: 'Female'},
  {value: 'Other', label: 'Other'},
];

export const STUDENT_FORM_GENDER_OPTIONS = [
  {value: '', label: 'Select gender'},
  {value: 'Male', label: 'Male'},
  {value: 'Female', label: 'Female'},
  {value: 'Other', label: 'Other'},
];

export const STUDENT_SORT_OPTIONS: Array<{
  value: StudentSortField;
  label: string;
}> = [
  {value: 'name', label: 'Name'},
  {value: 'roll_number', label: 'Roll Number'},
  {value: 'class', label: 'Class'},
  {value: 'gender', label: 'Gender'},
  {value: 'status', label: 'Status'},
];

export const STUDENT_SORT_DIRECTION_OPTIONS: Array<{
  value: StudentSortDirection;
  label: string;
}> = [
  {value: 'asc', label: 'Ascending (A–Z)'},
  {value: 'desc', label: 'Descending (Z–A)'},
];

export const STUDENT_PAGE_SIZE_OPTIONS = [
  {value: '10', label: '10 per page'},
  {value: '20', label: '20 per page'},
  {value: '50', label: '50 per page'},
];

export const DEFAULT_STUDENT_PAGE_SIZE = 10;

export const EMPTY_STUDENT_DRAFT: StudentDraft = {
  name: '',
  classId: '',
  dateOfBirth: '',
  gender: '',
  photoUrl: '',
  aadhaarNumber: '',
  birthCertificateNumber: '',
  documents: [],
  parentName: '',
  parentPhone: '',
  parentEmail: '',
  parentAddress: '',
  parentEmergencyNumber: '',
};

/** Build the editable draft for an existing student, mirroring the web drawer. */
export function studentToDraft(student: StudentRead): StudentDraft {
  return {
    name: student.name || '',
    classId: student.class_id ? String(student.class_id) : '',
    dateOfBirth: student.date_of_birth || '',
    gender: student.gender || '',
    photoUrl: student.photo_url || '',
    aadhaarNumber: student.aadhaar_number || '',
    birthCertificateNumber: student.birth_certificate_number || '',
    documents: Array.isArray(student.documents) ? student.documents : [],
    parentName: student.parent_name || '',
    parentPhone: student.parent_phone || '',
    parentEmail: student.parent_email || '',
    parentAddress: student.parent_address || '',
    parentEmergencyNumber: student.parent_emergency_number || '',
  };
}

/** Mirrors web `isValidPhone`: empty passes, otherwise 10-15 digits. */
export function isValidPhone(value: string): boolean {
  if (!value) return true;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/** Mirrors web `isValidEmail`: empty passes. */
export function isValidEmail(value: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (/[,\s;]/.test(trimmed) || (trimmed.match(/@/g) || []).length !== 1) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/** Mirrors web `isValidAadhaar`: empty passes; otherwise 12 digits with optional spaces/hyphens. */
export function isValidAadhaar(value: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!/^[\d\s-]+$/.test(trimmed)) return false;
  return trimmed.replace(/[\s-]/g, '').length === 12;
}

/** Strip separators from Aadhaar for submission. */
export function normalizeAadhaar(value: string): string {
  return (value || '').replace(/[\s-]/g, '').trim();
}

/** A `YYYY-MM-DD` date that is not after today. Empty passes. */
export function isNotFutureDate(value: string): boolean {
  if (!value) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return false;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date <= today;
}

export function validateStudentDraft(
  draft: StudentDraft,
  existingStudent?: StudentRead | null,
): StudentDraftErrors {
  const errors: StudentDraftErrors = {};
  const nameTrimmed = draft.name.trim();
  if (!nameTrimmed) {
    errors.name = 'Full name is required';
  } else if (nameTrimmed.length < 2) {
    errors.name = 'Name must be at least 2 characters';
  }
  if (!draft.classId) {
    errors.classId = 'Please select a class';
  }
  if (draft.dateOfBirth && !isNotFutureDate(draft.dateOfBirth)) {
    errors.dateOfBirth = 'Date of birth cannot be in the future';
  }
  if (draft.parentEmail && !isValidEmail(draft.parentEmail)) {
    errors.parentEmail = 'Enter a valid email address';
  }
  if (draft.parentPhone && !isValidPhone(draft.parentPhone)) {
    errors.parentPhone = 'Phone must have 10 to 15 digits';
  }
  if (
    draft.parentEmergencyNumber &&
    !isValidPhone(draft.parentEmergencyNumber)
  ) {
    errors.parentEmergencyNumber =
      'Emergency number must have 10 to 15 digits';
  }
  // On edit only changed Aadhaar input must pass the 12-digit rule. Stored
  // values from older data may not be 12 digits; leaving them untouched must
  // not block an unrelated save. Compare raw input against the raw stored
  // value and validate before normalizing so "----" cannot silently clear it.
  const aadhaarChanged = existingStudent
    ? draft.aadhaarNumber.trim() !==
      (existingStudent.aadhaar_number ?? '').trim()
    : Boolean(draft.aadhaarNumber);
  if (aadhaarChanged && !isValidAadhaar(draft.aadhaarNumber)) {
    errors.aadhaarNumber = 'Aadhaar must be exactly 12 digits';
  }
  return errors;
}

/** Add form dirty check matching the web drawer. */
export function isNewStudentDraftDirty(draft: StudentDraft): boolean {
  return Boolean(
    draft.name ||
      draft.classId ||
      draft.dateOfBirth ||
      draft.gender ||
      draft.photoUrl ||
      draft.aadhaarNumber ||
      draft.birthCertificateNumber ||
      draft.documents.length ||
      draft.parentName ||
      draft.parentPhone ||
      draft.parentEmail ||
      draft.parentAddress ||
      draft.parentEmergencyNumber,
  );
}

/** Create payload mirroring `StudentAddDrawer.handleSave`. */
export function buildStudentCreatePayload(
  draft: StudentDraft,
): StudentCreatePayload {
  return {
    name: draft.name.trim(),
    class_id: Number(draft.classId),
    date_of_birth: draft.dateOfBirth || null,
    gender: draft.gender || null,
    photo_url: draft.photoUrl || null,
    aadhaar_number: normalizeAadhaar(draft.aadhaarNumber) || null,
    birth_certificate_number: draft.birthCertificateNumber.trim() || null,
    documents: draft.documents.length ? draft.documents : null,
    parent_name: draft.parentName.trim() || null,
    parent_phone: draft.parentPhone.trim() || null,
    parent_email: draft.parentEmail.trim() || null,
    parent_address: draft.parentAddress.trim() || null,
    parent_emergency_number: draft.parentEmergencyNumber.trim() || null,
  };
}

/**
 * PATCH payload containing only fields that actually changed, mirroring
 * `StudentEditDrawer.handleSave`. Keeps optional values (notably photo and
 * documents, whose upload controls are deferred on Android) untouched.
 */
export function buildStudentUpdatePayload(
  student: StudentRead,
  draft: StudentDraft,
): StudentUpdatePayload {
  const same = (a: string | null | undefined, b: string | null | undefined) =>
    (a ?? '') === (b ?? '');
  const trimmedDiffers = (
    draftValue: string,
    stored: string | null | undefined,
  ) => draftValue.trim() !== (stored ?? '').trim();
  const updates: StudentUpdatePayload = {};
  const nextName = draft.name.trim();
  const aadhaarChanged =
    draft.aadhaarNumber.trim() !== (student.aadhaar_number ?? '').trim();

  if (!same(nextName, student.name)) updates.name = nextName;
  if (!same(draft.classId, String(student.class_id ?? ''))) {
    updates.class_id = Number(draft.classId);
  }
  if (!same(draft.dateOfBirth, student.date_of_birth)) {
    updates.date_of_birth = draft.dateOfBirth || null;
  }
  if (!same(draft.gender, student.gender)) {
    updates.gender = draft.gender || null;
  }
  if (!same(draft.photoUrl, student.photo_url)) {
    updates.photo_url = draft.photoUrl || null;
  }
  if (aadhaarChanged) {
    updates.aadhaar_number = normalizeAadhaar(draft.aadhaarNumber) || null;
  }
  if (
    trimmedDiffers(
      draft.birthCertificateNumber,
      student.birth_certificate_number,
    )
  ) {
    updates.birth_certificate_number =
      draft.birthCertificateNumber.trim() || null;
  }
  const existingDocuments = Array.isArray(student.documents)
    ? student.documents
    : [];
  if (JSON.stringify(draft.documents) !== JSON.stringify(existingDocuments)) {
    updates.documents = draft.documents.length ? draft.documents : null;
  }
  if (trimmedDiffers(draft.parentName, student.parent_name)) {
    updates.parent_name = draft.parentName.trim() || null;
  }
  if (trimmedDiffers(draft.parentPhone, student.parent_phone)) {
    updates.parent_phone = draft.parentPhone.trim() || null;
  }
  if (trimmedDiffers(draft.parentEmail, student.parent_email)) {
    updates.parent_email = draft.parentEmail.trim() || null;
  }
  if (trimmedDiffers(draft.parentAddress, student.parent_address)) {
    updates.parent_address = draft.parentAddress.trim() || null;
  }
  if (
    trimmedDiffers(
      draft.parentEmergencyNumber,
      student.parent_emergency_number,
    )
  ) {
    updates.parent_emergency_number =
      draft.parentEmergencyNumber.trim() || null;
  }
  return updates;
}

export interface StudentFilters {
  status: StudentStatusFilter;
  gender: string;
}

/** Client-side Status and Gender filters applied after the server read. */
export function filterStudents(
  students: StudentRead[],
  filters: StudentFilters,
): StudentRead[] {
  return students.filter(student => {
    const isActive = student.is_active !== false;
    if (filters.status === 'active' && !isActive) return false;
    if (filters.status === 'inactive' && isActive) return false;
    if (filters.gender && student.gender !== filters.gender) return false;
    return true;
  });
}

function compareText(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/** Local sort mirroring the web directory table header sorting. */
export function sortStudents(
  students: StudentRead[],
  sort: StudentSortField,
  direction: StudentSortDirection,
  classNameFor: (classId: number) => string,
): StudentRead[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...students].sort((a, b) => {
    if (sort === 'status') {
      const left = a.is_active !== false ? 1 : 0;
      const right = b.is_active !== false ? 1 : 0;
      return (left > right ? 1 : left < right ? -1 : 0) * factor;
    }
    let left = '';
    let right = '';
    switch (sort) {
      case 'roll_number':
        left = a.roll_number || '';
        right = b.roll_number || '';
        break;
      case 'class':
        left = classNameFor(a.class_id);
        right = classNameFor(b.class_id);
        break;
      case 'gender':
        left = a.gender || '';
        right = b.gender || '';
        break;
      case 'name':
      default:
        left = a.name || '';
        right = b.name || '';
        break;
    }
    return compareText(left, right) * factor;
  });
}

export function attendanceLabel(status: string | null | undefined): string {
  if (status === 'present') return 'Present';
  if (status === 'absent') return 'Absent';
  return 'Not Marked';
}

export type StudentBadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export function attendanceTone(
  status: string | null | undefined,
): StudentBadgeTone {
  if (status === 'present') return 'success';
  if (status === 'absent') return 'warning';
  return 'neutral';
}

/** View drawer uses the web's stronger "error" tone for absent students. */
export function attendanceDetailTone(
  status: string | null | undefined,
): StudentBadgeTone {
  if (status === 'present') return 'success';
  if (status === 'absent') return 'danger';
  return 'neutral';
}

export function statusLabel(isActive?: boolean | null): string {
  return isActive !== false ? 'Active' : 'Inactive';
}

export function statusTone(isActive?: boolean | null): StudentBadgeTone {
  return isActive !== false ? 'success' : 'neutral';
}

/** Long readable date for the details drawer; "Not provided" when absent. */
export function formatStudentDate(value?: string | null): string {
  if (!value) return 'Not provided';
  return formatDate(value, 'MMMM d, yyyy') || 'Not provided';
}

export function studentDocumentFilename(url: string): string {
  return String(url || '').split('/').pop() || 'Document';
}

/** Today's date as `YYYY-MM-DD`, used for the DOB picker max date. */
export function studentTodayIso(): string {
  return todayIso();
}
