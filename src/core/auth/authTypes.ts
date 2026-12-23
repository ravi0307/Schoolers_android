import type {LoginResponse, MeResponse} from '@/core/api/types';
import {sanitizeFeatureFlags, type FeatureFlags} from './features';
import {isUserRole, type UserRole} from './roles';

/**
 * Non-secret session identity cached for fast startup and for rendering the
 * portal when `/auth/me` is temporarily unreachable. Tokens are never stored
 * here — they live in Keystore-backed storage only.
 */
export interface AuthUser {
  userId: number;
  role: UserRole;
  schoolId: number | null;
  linkedPersonId: number | null;
  username: string | null;
  email: string | null;
  displayName: string | null;
  schoolName: string | null;
  schoolLogoUrl: string | null;
  features: FeatureFlags | null;
  markingSystem: string | null;
}

export function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<AuthUser>;
  return (
    typeof candidate.userId === 'number' &&
    Number.isFinite(candidate.userId) &&
    isUserRole(candidate.role)
  );
}

function toNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function toNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Builds the session user from the login response (no name/branding yet). */
export function buildUserFromLogin(
  response: LoginResponse,
  submittedUsername: string,
): AuthUser {
  if (!isUserRole(response.role)) {
    throw new Error('This account role is not supported by the Android app.');
  }
  const displayName =
    toNullableString(response.display_name) ??
    toNullableString(response.name) ??
    toNullableString(response.full_name) ??
    toNullableString(response.sender_name) ??
    null;
  return {
    userId: response.user_id,
    role: response.role,
    schoolId: toNullableNumber(response.school_id),
    linkedPersonId: toNullableNumber(response.linked_person_id),
    username: toNullableString(response.username) ?? submittedUsername,
    email: toNullableString(response.email),
    displayName,
    schoolName: null,
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
  };
}

/** Builds the session user from `GET /auth/me` when no cached identity exists. */
export function buildUserFromMe(me: MeResponse): AuthUser {
  if (!isUserRole(me.role)) {
    throw new Error('This account role is not supported by the Android app.');
  }
  return {
    userId: me.user_id,
    role: me.role,
    schoolId: toNullableNumber(me.school_id),
    linkedPersonId: toNullableNumber(me.linked_person_id),
    username: toNullableString(me.username),
    email: toNullableString(me.email),
    displayName: toNullableString(me.display_name),
    schoolName: toNullableString(me.school_name),
    schoolLogoUrl: toNullableString(me.school_logo_url),
    features: sanitizeFeatureFlags(me.features),
    markingSystem: toNullableString(me.marking_system),
  };
}

/**
 * Merges `/auth/me` details into the cached session user. Identity fields
 * (user id, role, school id) stay from the login session, mirroring the web
 * AuthContext.
 */
export function mergeUserWithMe(user: AuthUser, me: MeResponse): AuthUser {
  return {
    ...user,
    username: toNullableString(me.username) ?? user.username,
    email: toNullableString(me.email) ?? user.email,
    displayName: toNullableString(me.display_name) ?? user.displayName,
    schoolName: toNullableString(me.school_name),
    schoolLogoUrl: toNullableString(me.school_logo_url),
    features: sanitizeFeatureFlags(me.features),
    markingSystem: toNullableString(me.marking_system),
  };
}

export function displayNameForUser(user: AuthUser): string {
  return user.displayName?.trim() || user.username?.trim() || 'Schoolers user';
}
