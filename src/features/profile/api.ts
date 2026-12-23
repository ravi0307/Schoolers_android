import {authApi} from '@/core/api/authApi';
import {apiClient} from '@/core/api/client';
import type {
  ChangePasswordResponse,
  MyProfile,
  MyProfileUpdate,
  ParentChild,
} from '@/core/api/types';

/**
 * Thin wrappers over the real profile endpoints. The backend resolves the
 * account from the access token, so no id is ever sent by the client.
 */

export function getMyProfile(): Promise<MyProfile> {
  return authApi.getMyProfile();
}

export function updateMyProfile(fields: MyProfileUpdate): Promise<MyProfile> {
  return authApi.updateMyProfile(fields);
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResponse> {
  return authApi.changePassword(currentPassword, newPassword);
}

export async function getMyChildren(): Promise<ParentChild[]> {
  const {data} = await apiClient.get<ParentChild[]>('/parents/me/children');
  return data;
}
