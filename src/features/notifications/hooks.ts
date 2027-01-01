import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {getSessionVersion} from '@/core/auth/session';
import type {QueryParams} from '@/shared/communication';
import * as notificationsApi from './api';
import type {
  AdminNotificationRecord,
  MarkAllAdminNotificationsResult,
  MarkAllReadResponse,
  ParentNotificationListResponse,
  ParentNotificationRecord,
  PreferenceUpdate,
  PreferencesResponse,
  TeacherNotificationListResponse,
  TeacherNotificationRecord,
  UnreadCountResponse,
} from './types';
import {
  communicationKeys,
  parentNotificationKeys,
} from '@/features/communication/queryKeys';

export const PARENT_NOTIFICATIONS_QUERY_KEY = 'parent-notifications';
export const TEACHER_NOTIFICATIONS_QUERY_KEY = 'teacher-notifications';
export const ADMIN_NOTIFICATIONS_QUERY_KEY = 'admin-notifications';
export const PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY =
  'parent-notification-preferences';

export interface MarkNotificationVariables {
  id: number;
  read: boolean;
}

// Parent inbox --------------------------------------------------------------

export function useParentNotifications(params: QueryParams) {
  return useQuery<ParentNotificationListResponse>({
    queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'list', params],
    queryFn: () => notificationsApi.getParentNotifications(params),
  });
}

export function useParentNotificationDetail(notificationId: number | null) {
  return useQuery<ParentNotificationRecord>({
    queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'detail', notificationId],
    queryFn: () =>
      notificationsApi.getParentNotificationDetail(notificationId as number),
    enabled: notificationId !== null,
  });
}

export function useParentUnreadCount() {
  return useQuery<UnreadCountResponse>({
    queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
    queryFn: () => notificationsApi.getParentUnreadCount(),
  });
}

export function useMarkParentNotification() {
  const queryClient = useQueryClient();
  return useMutation<
    ParentNotificationRecord,
    unknown,
    MarkNotificationVariables
  >({
    mutationFn: ({id, read}) =>
      read
        ? notificationsApi.markParentNotificationRead(id)
        : notificationsApi.markParentNotificationUnread(id),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        parentNotificationKeys.detail(variables.id),
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.listRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.unreadCount(),
      });
      // Invalidate communication summary and feed so unread counts update
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.summaryRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.feedRoot(),
      });
    },
  });
}

export function useMarkAllParentNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<MarkAllReadResponse, unknown, void>({
    mutationFn: () => notificationsApi.markAllParentNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.listRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.unreadCount(),
      });
      // Invalidate communication summary and feed so unread counts update
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.summaryRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.feedRoot(),
      });
    },
  });
}

export function useParentNotificationPreferences() {
  return useQuery<PreferencesResponse>({
    queryKey: [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY],
    queryFn: () => notificationsApi.getParentNotificationPreferences(),
  });
}

interface PreferenceMutationContext {
  sessionVersion: number;
}

export function useUpdateParentNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation<
    PreferencesResponse,
    unknown,
    PreferenceUpdate[],
    PreferenceMutationContext
  >({
    mutationFn: preferences =>
      notificationsApi.updateParentNotificationPreferences(preferences),
    onMutate: () => ({sessionVersion: getSessionVersion()}),
    onSuccess: async (updated, _preferences, context) => {
      // A response from a previous session must never repopulate the shared
      // cache after sign-out or after another parent signs in.
      if (!context || getSessionVersion() !== context.sessionVersion) {
        return;
      }
      // Cancel any outstanding preferences GET so an older snapshot cannot
      // replace this save response in the cache.
      await queryClient.cancelQueries({
        queryKey: [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY],
      });
      if (getSessionVersion() !== context.sessionVersion) {
        return;
      }
      // Preserve channel availability metadata if a save response only
      // includes preferences, so a follow-up render never loses the notice.
      queryClient.setQueryData<PreferencesResponse>(
        [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY],
        current => ({
          channels: updated.channels ?? current?.channels ?? {},
          preferences: updated.preferences ?? current?.preferences ?? [],
        }),
      );
    },
  });
}

// Teacher inbox -------------------------------------------------------------

export function useTeacherNotifications(params: QueryParams) {
  return useQuery<TeacherNotificationListResponse>({
    queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'list', params],
    queryFn: () => notificationsApi.getTeacherNotifications(params),
  });
}

export function useTeacherNotificationDetail(notificationId: number | null) {
  return useQuery<TeacherNotificationRecord>({
    queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'detail', notificationId],
    queryFn: () =>
      notificationsApi.getTeacherNotificationDetail(notificationId as number),
    enabled: notificationId !== null,
  });
}

export function useTeacherUnreadCount() {
  return useQuery<UnreadCountResponse>({
    queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
    queryFn: () => notificationsApi.getTeacherUnreadCount(),
  });
}

export function useMarkTeacherNotification() {
  const queryClient = useQueryClient();
  return useMutation<
    TeacherNotificationRecord,
    unknown,
    MarkNotificationVariables
  >({
    mutationFn: ({id, read}) =>
      read
        ? notificationsApi.markTeacherNotificationRead(id)
        : notificationsApi.markTeacherNotificationUnread(id),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        [TEACHER_NOTIFICATIONS_QUERY_KEY, 'detail', variables.id],
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'list'],
      });
      void queryClient.invalidateQueries({
        queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
      });
    },
  });
}

export function useMarkAllTeacherNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<MarkAllReadResponse, unknown, void>({
    mutationFn: () => notificationsApi.markAllTeacherNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'list'],
      });
      void queryClient.invalidateQueries({
        queryKey: [TEACHER_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
      });
    },
  });
}

// Admin notifications -------------------------------------------------------

export function useAdminNotifications(schoolId?: number | null) {
  return useQuery<AdminNotificationRecord[]>({
    queryKey: [ADMIN_NOTIFICATIONS_QUERY_KEY, 'school', schoolId],
    queryFn: () =>
      notificationsApi.getSchoolNotifications(schoolId as number),
    enabled: schoolId != null,
  });
}

export function useMarkAdminNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation<AdminNotificationRecord, unknown, number>({
    mutationFn: notificationId =>
      notificationsApi.markSchoolNotificationRead(notificationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [ADMIN_NOTIFICATIONS_QUERY_KEY],
      });
    },
  });
}

/**
 * Mirrors the web Mark All as Read loop: PATCH each unread notification
 * sequentially, count failures without aborting, then invalidate once even
 * when some rows could not be updated.
 */
export function useMarkAllAdminNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<MarkAllAdminNotificationsResult, unknown, number[]>({
    mutationFn: async notificationIds => {
      let updated = 0;
      let failed = 0;
      for (const notificationId of notificationIds) {
        try {
          await notificationsApi.markSchoolNotificationRead(notificationId);
          updated += 1;
        } catch {
          failed += 1;
        }
      }
      return {total: notificationIds.length, updated, failed};
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: [ADMIN_NOTIFICATIONS_QUERY_KEY],
      }),
  });
}
