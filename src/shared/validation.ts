/**
 * Shared form validation helpers ported from the web
 * `schoolers_frontend/src/utils/validation.js`. Used by the admin Students
 * and Staff modules.
 */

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
