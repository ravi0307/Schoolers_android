/**
 * Pure normalization, validation, payload, filtering and presentation helpers
 * for the admin Staff module. Ported from
 * `schoolers_frontend/src/pages/admin/AdminStaff.jsx` and the web validation
 * utilities.
 */

import type {StaffAttendanceRecord} from '@/features/attendance/types';
import {formatDate, todayIso} from '@/shared/format';
import {
  isNotFutureDate,
  isValidAadhaar,
  isValidEmail,
  isValidPhone,
  normalizeAadhaar,
} from '@/shared/validation';
import type {
  NormalizedStaff,
  StaffDraft,
  StaffDraftErrors,
  StaffFilters,
  StaffPayload,
  StaffRead,
  StaffRoleCategory,
} from './types';

export type StaffBadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export const STAFF_ATTENDANCE_STATUS_OPTIONS = [
  'Present',
  'Absent',
  'Not Marked',
  'On leave',
  'Half day',
];

export const STAFF_MARITAL_STATUS_OPTIONS = [
  {value: '', label: 'Select marital status'},
  {value: 'Single', label: 'Single'},
  {value: 'Married', label: 'Married'},
  {value: 'Divorced', label: 'Divorced'},
  {value: 'Widowed', label: 'Widowed'},
];

export const STAFF_GENDER_OPTIONS = [
  {value: '', label: 'Select gender'},
  {value: 'Male', label: 'Male'},
  {value: 'Female', label: 'Female'},
  {value: 'Other', label: 'Other'},
];

export const STAFF_PAGE_SIZE_OPTIONS = [
  {value: '10', label: '10 per page'},
  {value: '20', label: '20 per page'},
  {value: '50', label: '50 per page'},
];

export const DEFAULT_STAFF_PAGE_SIZE = 10;

export const EMPTY_STAFF_DRAFT: StaffDraft = {
  name: '',
  roleCategory: '',
  customRoleTitle: '',
  drivingLicense: '',
  phone: '',
  email: '',
  dateOfBirth: '',
  dateOfJoining: '',
  maritalStatus: '',
  gender: '',
  presentAddress: '',
  permanentAddress: '',
  aadhaarNumber: '',
  emergencyContact: '',
};

function getPersonValue(
  person: Partial<StaffRead> | null | undefined,
  keys: string[],
): string {
  if (!person) return '';
  const record = person as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (value !== null && value !== undefined && value !== '') {
      return String(value);
    }
  }
  return '';
}

/** Web role-category mapping, including legacy role/title fallbacks. */
export function normalizeStaffPerson(person: StaffRead): NormalizedStaff {
  const storedRole = getPersonValue(person, ['role_title', 'role']);
  const compactRole = storedRole.replace(/[^a-z]/gi, '').toLowerCase();
  const lowerRole = storedRole.toLowerCase();
  const roleCategory: StaffRoleCategory =
    compactRole === 'subadmin'
      ? 'Sub-Admin'
      : storedRole === 'Teacher' || lowerRole.includes('teacher')
      ? 'Teacher'
      : storedRole === 'Pilot' || lowerRole.includes('pilot')
      ? 'Pilot'
      : 'Other staff';

  const canonicalRoleTitle =
    roleCategory === 'Sub-Admin' ? 'subadmin' : roleCategory.toLowerCase();
  const storedRoleKey =
    roleCategory === 'Sub-Admin'
      ? compactRole
      : storedRole.trim().toLowerCase();
  const hasCustomTitle =
    Boolean(storedRole) &&
    storedRole !== 'Other staff' &&
    storedRoleKey !== canonicalRoleTitle;

  return {
    ...person,
    role_title: storedRole || 'Other staff',
    role_category: roleCategory,
    custom_role_title: hasCustomTitle ? storedRole : '',
    email: getPersonValue(person, ['email', 'email_id']),
    date_of_birth: getPersonValue(person, ['date_of_birth', 'dob']),
    date_of_joining: getPersonValue(person, [
      'date_of_joining',
      'joining_date',
    ]),
    marital_status: getPersonValue(person, ['marital_status']),
    driving_license: getPersonValue(person, [
      'driving_license',
      'dl_number',
    ]),
    gender: getPersonValue(person, ['gender']),
    emergency_contact: getPersonValue(person, [
      'emergency_number',
      'emergency_contact',
      'emergency_contact_number',
    ]),
    aadhaar_number: getPersonValue(person, [
      'aadhaar_card',
      'aadhaar_number',
      'aadhaar_card_number',
    ]),
  };
}

export function staffIdOf(
  person: Pick<StaffRead, 'staff_id'> & {id?: number},
): number {
  return person.staff_id || person.id || 0;
}

export function staffIdLabel(staffId: number | null | undefined): string {
  return `STAFF${String(staffId ?? '').padStart(3, '0')}`;
}

export function staffRoleLabel(person: Partial<StaffRead>): string {
  return person.role_title || person.role || 'Other staff';
}

export function staffRoleTone(role: string | null | undefined): StaffBadgeTone {
  switch (role) {
    case 'Teacher':
      return 'primary';
    case 'Pilot':
      return 'info';
    case 'Office Assistant':
      return 'warning';
    case 'Sub-Admin':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function staffAttendanceTone(
  status: string | null | undefined,
): StaffBadgeTone {
  switch (status) {
    case 'Present':
      return 'success';
    case 'Absent':
      return 'danger';
    case 'On leave':
      return 'warning';
    case 'Half day':
      return 'info';
    default:
      return 'neutral';
  }
}

export function staffEmploymentStatus(isActive?: boolean | null): {
  label: 'Active' | 'Inactive';
  tone: StaffBadgeTone;
} {
  return isActive === false
    ? {label: 'Inactive', tone: 'neutral'}
    : {label: 'Active', tone: 'success'};
}

/** Whether the actor may edit/remove this staff row (web RBAC parity). */
export function canManageStaffRow(
  canAssignSubAdmin: boolean,
  person: Pick<NormalizedStaff, 'role_category'>,
): boolean {
  return canAssignSubAdmin || person.role_category !== 'Sub-Admin';
}

/**
 * Role / Title options for the Add/Edit form. Sub-Admin assignment is only
 * offered to Admin actors, or preserved when editing an existing Sub-Admin
 * walk-in payload.
 */
export function staffRoleFormOptions(
  canAssignSubAdmin: boolean,
  currentRoleCategory?: string | null,
): Array<{value: string; label: string}> {
  const options = [
    {value: '', label: 'Select role'},
    {value: 'Teacher', label: 'Teacher'},
    {value: 'Pilot', label: 'Pilot'},
    {value: 'Office Assistant', label: 'Office Assistant'},
    {value: 'Other staff', label: 'Other staff'},
  ];
  if (canAssignSubAdmin || currentRoleCategory === 'Sub-Admin') {
    options.push({value: 'Sub-Admin', label: 'Sub-Admin'});
  }
  return options;
}

/** Build the editable draft for an existing staff member (web startEdit). */
export function staffToDraft(person: StaffRead): StaffDraft {
  const normalized = normalizeStaffPerson(person);
  const hasCustomTitle = Boolean(normalized.custom_role_title);
  return {
    name: person.name || '',
    // Custom titles (including titles containing "teacher"/"pilot") are
    // preserved as Other staff drafts so routine edits do not rewrite the
    // stored role or introduce role-specific requirements.
    roleCategory: hasCustomTitle
      ? 'Other staff'
      : normalized.role_category,
    customRoleTitle: normalized.custom_role_title,
    drivingLicense: normalized.driving_license || '',
    phone: person.phone || '',
    email: normalized.email || '',
    dateOfBirth: normalized.date_of_birth || '',
    dateOfJoining: normalized.date_of_joining || '',
    maritalStatus: normalized.marital_status || '',
    gender: normalized.gender || '',
    presentAddress: getPersonValue(person, [
      'present_address',
      'current_address',
    ]),
    permanentAddress: getPersonValue(person, ['permanent_address']),
    aadhaarNumber: normalized.aadhaar_number || '',
    emergencyContact: normalized.emergency_contact || '',
  };
}

export function validateStaffDraft(draft: StaffDraft): StaffDraftErrors {
  const errors: StaffDraftErrors = {};
  if (!draft.name.trim()) {
    errors.name = 'Full name is required';
  }
  if (!draft.roleCategory) {
    errors.roleCategory = 'Select a role';
  }
  if (draft.roleCategory === 'Other staff' && !draft.customRoleTitle.trim()) {
    errors.customRoleTitle = 'Staff title is required';
  } else if (
    draft.roleCategory === 'Other staff' &&
    draft.customRoleTitle.replace(/[^a-z]/gi, '').toLowerCase() === 'subadmin'
  ) {
    errors.customRoleTitle =
      'Use the Sub-Admin role option instead of a custom title';
  }
  if (draft.roleCategory === 'Pilot' && !draft.drivingLicense.trim()) {
    errors.drivingLicense = 'Driving license number is required';
  }
  if (!draft.phone.trim()) {
    errors.phone = 'Phone number is required';
  } else if (!isValidPhone(draft.phone)) {
    errors.phone = 'Phone must have 10 to 15 digits';
  }
  if (!draft.email.trim()) {
    errors.email = 'Email ID is required';
  } else if (!isValidEmail(draft.email)) {
    errors.email = 'Enter a valid email address';
  }
  if (!draft.dateOfBirth) {
    errors.dateOfBirth = 'Date of birth is required';
  } else if (!isNotFutureDate(draft.dateOfBirth)) {
    errors.dateOfBirth = 'Date of birth cannot be in the future';
  }
  if (draft.dateOfJoining && !isNotFutureDate(draft.dateOfJoining)) {
    errors.dateOfJoining = 'Joining date cannot be in the future';
  } else if (
    draft.dateOfJoining &&
    draft.dateOfBirth &&
    draft.dateOfJoining < draft.dateOfBirth
  ) {
    errors.dateOfJoining = 'Joining date cannot be before the date of birth';
  }
  if (!draft.maritalStatus) {
    errors.maritalStatus = 'Select a marital status';
  }
  if (!draft.gender) {
    errors.gender = 'Select a gender';
  }
  if (!draft.aadhaarNumber.trim()) {
    errors.aadhaarNumber = 'Aadhaar number is required';
  } else if (!isValidAadhaar(draft.aadhaarNumber)) {
    errors.aadhaarNumber = 'Aadhaar must be exactly 12 digits';
  }
  if (!draft.presentAddress.trim()) {
    errors.presentAddress = 'Present address is required';
  }
  if (!draft.permanentAddress.trim()) {
    errors.permanentAddress = 'Permanent address is required';
  }
  if (!draft.emergencyContact.trim()) {
    errors.emergencyContact = 'Emergency contact number is required';
  } else if (!isValidPhone(draft.emergencyContact)) {
    errors.emergencyContact =
      'Emergency number must have 10 to 15 digits';
  }
  return errors;
}

export function isNewStaffDraftDirty(draft: StaffDraft): boolean {
  return Object.values(draft).some(value => Boolean(value));
}

/** Full create/update payload mirroring the web Staff form submit. */
export function buildStaffPayload(draft: StaffDraft): StaffPayload {
  return {
    name: draft.name.trim(),
    role:
      draft.roleCategory === 'Other staff'
        ? draft.customRoleTitle.trim()
        : draft.roleCategory,
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    date_of_birth: draft.dateOfBirth,
    date_of_joining: draft.dateOfJoining || null,
    marital_status: draft.maritalStatus,
    gender: draft.gender,
    present_address: draft.presentAddress.trim(),
    permanent_address: draft.permanentAddress.trim(),
    aadhaar_card: normalizeAadhaar(draft.aadhaarNumber),
    emergency_number: draft.emergencyContact.trim(),
    driving_license:
      draft.roleCategory === 'Pilot' ? draft.drivingLicense.trim() : null,
  };
}

/** Compare the normalized initial edit payload with the current draft. */
export function isStaffDraftDirty(
  existing: StaffRead,
  draft: StaffDraft,
): boolean {
  return (
    JSON.stringify(buildStaffPayload(staffToDraft(existing))) !==
    JSON.stringify(buildStaffPayload(draft))
  );
}

/** Role filter options built from loaded staff categories + custom titles. */
export function staffFilterRoleOptions(
  staff: NormalizedStaff[],
): Array<{value: string; label: string}> {
  const roles = new Set<string>();
  staff.forEach(person => {
    if (person.role_category) roles.add(person.role_category);
    if (person.role_title && person.role_category === 'Other staff') {
      roles.add(person.role_title);
    }
  });
  return Array.from(roles)
    .sort()
    .map(role => ({value: role, label: role}));
}

/** Client-side search / role / attendance-status filtering (web parity). */
export function filterStaff(
  staff: NormalizedStaff[],
  filters: Pick<StaffFilters, 'search' | 'role' | 'attendance'>,
  statuses: Record<number, string>,
  saved?: Record<number, string>,
): NormalizedStaff[] {
  const query = filters.search.toLowerCase();
  return staff.filter(person => {
    const id = staffIdOf(person);
    const matchesSearch =
      !query ||
      `${person.name || ''} ${person.role_title || ''} ${
        person.email || ''
      } ${id} ${staffIdLabel(id)}`
        .toLowerCase()
        .includes(query);
    const matchesRole =
      !filters.role ||
      person.role_category === filters.role ||
      person.role_title === filters.role;
    const status = statuses[id] || 'Present';
    const isRecorded = saved ? saved[id] !== undefined : statuses[id] !== undefined;
    const matchesAttendance =
      !filters.attendance ||
      (filters.attendance === 'Not Marked'
        ? !isRecorded || status === 'Not Marked'
        : status === filters.attendance);
    return matchesSearch && matchesRole && matchesAttendance;
  });
}

export interface StaffAttendanceSummary {
  total: number;
  recorded: number;
  present: number;
  absent: number;
  notMarked: number;
}

/** Summary counts from recorded (`saved`) attendance rows only. */
export function summarizeStaffAttendance(
  totalStaff: number,
  saved: Record<number, string>,
): StaffAttendanceSummary {
  const entries = Object.values(saved);
  return {
    total: totalStaff,
    recorded: entries.length,
    present: entries.filter(status => status === 'Present').length,
    absent: entries.filter(status => status === 'Absent').length,
    notMarked: totalStaff - entries.length,
  };
}

export interface StaffHistorySummary {
  presentDays: number;
  absentDays: number;
  recordedDays: number;
}

export function summarizeStaffHistory(
  rows: StaffAttendanceRecord[],
): StaffHistorySummary {
  return {
    presentDays: rows.filter(row => row.status === 'Present').length,
    absentDays: rows.filter(row => row.status === 'Absent').length,
    recordedDays: new Set(rows.map(row => row.date)).size,
  };
}

export function sortStaffHistoryDesc(
  rows: StaffAttendanceRecord[],
): StaffAttendanceRecord[] {
  return [...rows].sort((a, b) =>
    String(b.date).localeCompare(String(a.date)),
  );
}

/** Web `formatDateShort`: `dd MMM yyyy` (e.g. `01 May 2014`). */
export function formatStaffDateShort(
  value: string | null | undefined,
): string {
  if (!value) return '';
  return formatDate(value, 'dd MMM yyyy') || String(value);
}

/** Web `formatDateReadable`: `EEE, MMM d, yyyy`. */
export function formatStaffDateReadable(
  value: string | null | undefined,
): string {
  if (!value) return '';
  return formatDate(value, 'EEE, MMM d, yyyy') || String(value);
}

/** UTC date subtraction mirroring the web `isoDaysAgo`. */
export function isoDaysAgo(iso: string, days: number): string {
  if (!iso) return '';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

/** Today's date as `YYYY-MM-DD`, used as the DOB/joining picker max. */
export function staffTodayIso(): string {
  return todayIso();
}
