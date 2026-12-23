import {apiClient} from './client';
import type {
  ChangePasswordResponse,
  ForgotPasswordResponse,
  LoginResponse,
  MeResponse,
  MyProfile,
  MyProfileUpdate,
} from './types';

/** Thin wrappers over the real auth service endpoints. */
export const authApi = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const {data} = await apiClient.post<LoginResponse>('/auth/login', {
      username,
      password,
    });
    return data;
  },

  async me(): Promise<MeResponse> {
    const {data} = await apiClient.get<MeResponse>('/auth/me');
    return data;
  },

  /** The caller's own profile; the backend resolves the account from the token. */
  async getMyProfile(): Promise<MyProfile> {
    const {data} = await apiClient.get<MyProfile>('/auth/me/profile');
    return data;
  },

  /**
   * Saves only fields the server advertises in `editable_fields`. Sending a
   * field outside the role allowlist is rejected with 403.
   */
  async updateMyProfile(fields: MyProfileUpdate): Promise<MyProfile> {
    const {data} = await apiClient.patch<MyProfile>(
      '/auth/me/profile',
      fields,
    );
    return data;
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordResponse> {
    const {data} = await apiClient.post<ChangePasswordResponse>(
      '/auth/change-password',
      {
        current_password: currentPassword,
        new_password: newPassword,
      },
    );
    return data;
  },

  /** Step 1 of the anonymous reset flow; response is uniform for any identifier. */
  async forgotPassword(identifier: string): Promise<ForgotPasswordResponse> {
    const {data} = await apiClient.post<ForgotPasswordResponse>(
      '/auth/forgot-password',
      {identifier},
    );
    return data;
  },

  /** Step 3: submit the 6-digit OTP and the new password. */
  async resetForgotPassword(
    identifier: string,
    otp: string,
    newPassword: string,
  ): Promise<ForgotPasswordResponse> {
    const {data} = await apiClient.post<ForgotPasswordResponse>(
      '/auth/forgot-password/reset',
      {
        identifier,
        otp,
        new_password: newPassword,
      },
    );
    return data;
  },
};
