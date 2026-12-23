/**
 * Request/response contracts for the Schoolers auth service
 * (schoolers_backend/services/auth_service/schemas.py + router.py).
 */

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  role: string;
  school_id: number | null;
  user_id: number;
  linked_person_id: number | null;
  // Optional profile fields: the backend currently returns no name on login,
  // but the web client tolerates them when present.
  username?: string | null;
  email?: string | null;
  display_name?: string | null;
  name?: string | null;
  full_name?: string | null;
  sender_name?: string | null;
}

export interface RefreshResponse {
  access_token: string;
  token_type?: string;
}

export interface MeResponse {
  user_id: number;
  role: string;
  school_id: number | null;
  linked_person_id: number | null;
  school_name: string | null;
  school_logo_url: string | null;
  username: string | null;
  email: string | null;
  display_name: string | null;
  features: Record<string, boolean> | null;
  marking_system: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
  reset_token?: string | null;
  reset_expires_at?: string | null;
  user_id?: number | null;
  identifier?: string | null;
  email?: string | null;
}

export interface ChangePasswordResponse {
  message: string;
}

/**
 * The signed-in user's own profile (`GET /auth/me/profile`). Identity always
 * comes from the access token; `editable_fields` is the server-side allowlist
 * for `PATCH /auth/me/profile`.
 */
export interface MyProfile {
  user_id: number;
  username: string;
  role: string;
  school_id: number | null;
  school_name: string | null;
  school_logo_url: string | null;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  is_active: boolean;
  account_status: string;
  account_created_at: string | null;
  joined_on: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  marital_status: string | null;
  present_address: string | null;
  permanent_address: string | null;
  address: string | null;
  emergency_number: string | null;
  designation: string | null;
  person_type: string | null;
  editable_fields: string[];
}

/** Only the whitelisted self-service fields accepted by the backend. */
export interface MyProfileUpdate {
  full_name?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  marital_status?: string | null;
  present_address?: string | null;
  permanent_address?: string | null;
  address?: string | null;
  emergency_number?: string | null;
}

/** A linked child returned by `GET /parents/me/children`. */
export interface ParentChild {
  student_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  admission_no: string;
  name: string;
  photo_url: string | null;
}
