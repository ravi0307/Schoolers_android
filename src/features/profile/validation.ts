import type {MyProfileUpdate} from '@/core/api/types';
import {
  normalizeValue,
  type ProfileField,
  type ProfileFormValues,
} from './fields';

export const CURRENT_PASSWORD_REQUIRED_MESSAGE =
  'Enter your current password.';
export const NEW_PASSWORD_MIN_MESSAGE =
  'The new password must be at least 8 characters.';
export const NEW_PASSWORD_MAX_MESSAGE =
  'The new password must be at most 72 characters.';
export const PASSWORDS_MISMATCH_MESSAGE =
  'The two new passwords do not match.';
export const FULL_NAME_REQUIRED_MESSAGE = 'Full name cannot be empty.';

export interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Mirrors the backend/auth drawer rules; returns the first problem found. */
export function validateChangePassword(values: ChangePasswordValues): string | null {
  if (!values.currentPassword) {
    return CURRENT_PASSWORD_REQUIRED_MESSAGE;
  }
  if (values.newPassword.length < 8) {
    return NEW_PASSWORD_MIN_MESSAGE;
  }
  if (values.newPassword.length > 72) {
    return NEW_PASSWORD_MAX_MESSAGE;
  }
  if (values.newPassword !== values.confirmPassword) {
    return PASSWORDS_MISMATCH_MESSAGE;
  }
  return null;
}

export function isProfileDirty(
  fields: readonly ProfileField[],
  form: ProfileFormValues,
  initial: ProfileFormValues,
): boolean {
  return fields.some(
    field => normalizeValue(form[field]) !== normalizeValue(initial[field]),
  );
}

export interface ProfileUpdateResult {
  payload: MyProfileUpdate;
  error: string | null;
}

/**
 * Builds a PATCH payload containing only changed, server-allowed fields.
 * Blank optional fields are sent as `null` so the backend clears them.
 */
export function buildProfileUpdate(
  fields: readonly ProfileField[],
  form: ProfileFormValues,
  initial: ProfileFormValues,
): ProfileUpdateResult {
  const payload: MyProfileUpdate = {};
  fields.forEach(field => {
    const next = normalizeValue(form[field]) || null;
    const original = normalizeValue(initial[field]) || null;
    if (next !== original) {
      payload[field] = next;
    }
  });

  if (fields.includes('full_name') && !normalizeValue(form.full_name)) {
    return {payload: {}, error: FULL_NAME_REQUIRED_MESSAGE};
  }

  return {payload, error: null};
}
