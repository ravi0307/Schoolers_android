import type {MyProfile} from '@/core/api/types';
import {ROLE_LABELS, isUserRole} from '@/core/auth/roles';

/**
 * Field metadata shared by every profile edit surface, ported from
 * `schoolers_frontend/src/pages/profile/profileFieldConfig.js`.
 *
 * Only fields the server advertises in `editable_fields` are ever rendered;
 * this file never grants edit rights.
 */

export type ProfileField =
  | 'full_name'
  | 'phone'
  | 'date_of_birth'
  | 'gender'
  | 'marital_status'
  | 'present_address'
  | 'permanent_address'
  | 'address'
  | 'emergency_number';

export interface ProfileFieldConfig {
  label: string;
  type: 'text' | 'tel' | 'date' | 'select' | 'textarea';
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export const FIELD_CONFIG: Record<ProfileField, ProfileFieldConfig> = {
  full_name: {
    label: 'Full name',
    type: 'text',
    required: true,
    placeholder: 'Your full name',
  },
  phone: {
    label: 'Phone number',
    type: 'tel',
    placeholder: 'Phone number',
  },
  date_of_birth: {
    label: 'Date of birth',
    type: 'date',
  },
  gender: {
    label: 'Gender',
    type: 'select',
    options: ['Male', 'Female', 'Other'],
  },
  marital_status: {
    label: 'Marital status',
    type: 'select',
    options: ['Single', 'Married', 'Divorced', 'Widowed'],
  },
  present_address: {
    label: 'Present address',
    type: 'textarea',
    placeholder: 'Where you currently live',
  },
  permanent_address: {
    label: 'Permanent address',
    type: 'textarea',
    placeholder: 'Your permanent address',
  },
  address: {
    label: 'Address',
    type: 'textarea',
    placeholder: 'Your home address',
  },
  emergency_number: {
    label: 'Emergency contact number',
    type: 'tel',
    placeholder: 'Someone we can call in an emergency',
  },
};

/** Every editable field, in a stable display order. */
export const ALL_EDITABLE_ORDER: ProfileField[] = [
  'full_name',
  'phone',
  'date_of_birth',
  'gender',
  'marital_status',
  'present_address',
  'permanent_address',
  'address',
  'emergency_number',
];

/** The personal-information card's editable subset. */
export const PERSONAL_FIELD_ORDER: ProfileField[] = [
  'full_name',
  'date_of_birth',
  'gender',
  'marital_status',
  'present_address',
];

/** The contact-information card's editable subset (email is read-only). */
export const CONTACT_FIELD_ORDER: ProfileField[] = [
  'phone',
  'emergency_number',
  'permanent_address',
  'address',
];

export const STAFF_ROLES = new Set(['teacher', 'staff', 'pilot']);
export const PLATFORM_ROLES = new Set(['master', 'submaster']);

export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Trims the way the backend does, so `"  "` and `""` both compare equal to a
 * missing value and an unchanged field never produces a pointless PATCH.
 */
export function normalizeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return typeof value === 'string' ? value.trim() : String(value);
}

/** Intersects a display order with the server's allowlist for this role. */
export function editableFields(
  profile: Pick<MyProfile, 'editable_fields'> | null | undefined,
  order: readonly ProfileField[],
): ProfileField[] {
  const allowed = new Set(profile?.editable_fields ?? []);
  return order.filter(
    field => allowed.has(field) && Object.prototype.hasOwnProperty.call(FIELD_CONFIG, field),
  );
}

/** Seeds a form field from the profile read model. */
export function profileFieldValue(
  profile: Partial<MyProfile> | null | undefined,
  field: ProfileField,
): string {
  if (!profile) {
    return '';
  }
  if (field === 'full_name') {
    return profile.display_name ?? '';
  }
  const value = profile[field];
  return value === null || value === undefined ? '' : String(value);
}

export type ProfileFormValues = Record<string, string>;

export function seedProfileForm(
  profile: Partial<MyProfile> | null | undefined,
  fields: readonly ProfileField[],
): ProfileFormValues {
  const form: ProfileFormValues = {};
  fields.forEach(field => {
    form[field] = profileFieldValue(profile, field);
  });
  return form;
}

const ROLE_ID_PREFIX: Record<string, string> = {
  teacher: 'TCH',
  parent: 'PAR',
  admin: 'ADM',
  subadmin: 'SA',
  master: 'MST',
  submaster: 'SUB',
  pilot: 'PIL',
  staff: 'STF',
};

/** Presentational account code (e.g. TCH0001); never sent back to the API. */
export function derivedAccountId(userId: number | null | undefined, role: string): string {
  const prefix = ROLE_ID_PREFIX[role] || 'USR';
  const id = Number(userId);
  if (!Number.isFinite(id)) {
    return prefix;
  }
  return `${prefix}${String(Math.trunc(id)).padStart(4, '0')}`;
}

export function roleLabel(role: string | null | undefined): string {
  if (role && isUserRole(role)) {
    return ROLE_LABELS[role];
  }
  return 'Account';
}

const PERSON_TYPE_LABELS: Record<string, string> = {
  teacher: 'Teaching',
  pilot: 'Pilot',
  admin: 'School admin',
  staff: 'Support staff',
};

export function personTypeLabel(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  return (
    PERSON_TYPE_LABELS[value] ??
    value.charAt(0).toUpperCase() + value.slice(1)
  );
}

export function pageDescription(role: string | null | undefined): string {
  if (role === 'parent') {
    return 'View and manage your family, contact and account information.';
  }
  if (role && PLATFORM_ROLES.has(role)) {
    return 'View and manage your profile, access level and account information.';
  }
  return 'View and manage your personal, professional and account information.';
}
