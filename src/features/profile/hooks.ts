import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {
  ChangePasswordResponse,
  MyProfile,
  MyProfileUpdate,
} from '@/core/api/types';
import * as profileApi from './api';

export const MY_PROFILE_QUERY_KEY = ['profile', 'me'] as const;
export const MY_CHILDREN_QUERY_KEY = ['profile', 'children'] as const;

export function useMyProfile() {
  return useQuery<MyProfile>({
    queryKey: MY_PROFILE_QUERY_KEY,
    queryFn: () => profileApi.getMyProfile(),
  });
}

/** Only parents have linked children; disabled for every other role. */
export function useMyChildren(enabled: boolean) {
  return useQuery({
    queryKey: MY_CHILDREN_QUERY_KEY,
    queryFn: () => profileApi.getMyChildren(),
    enabled,
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation<MyProfile, unknown, MyProfileUpdate>({
    mutationFn: fields => profileApi.updateMyProfile(fields),
    onSuccess: updated => {
      queryClient.setQueryData(MY_PROFILE_QUERY_KEY, updated);
    },
  });
}

export function useChangePassword() {
  return useMutation<
    ChangePasswordResponse,
    unknown,
    {currentPassword: string; newPassword: string}
  >({
    mutationFn: ({currentPassword, newPassword}) =>
      profileApi.changePassword(currentPassword, newPassword),
  });
}
