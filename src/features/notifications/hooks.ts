import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {QueryParams} from '@/shared/communication';
import * as notificationsApi from './api';
import type {
  MarkAllReadResponse,
  ParentNotificationListResponse,
  ParentNotificationRecord,
  TeacherNotificationListResponse,
  TeacherNotificationRecord,
  UnreadCountResponse,
} from './types';

export const PARENT_NOTIFICATIONS_QUERY_KEY = 'parent-notifications';
export const TEACHER_NOTIFICATIONS_QUERY_KEY = 'teacher-notifications';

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
        [PARENT_NOTIFICATIONS_QUERY_KEY, 'detail', variables.id],
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'list'],
      });
      void queryClient.invalidateQueries({
        queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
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
        queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'list'],
      });
      void queryClient.invalidateQueries({
        queryKey: [PARENT_NOTIFICATIONS_QUERY_KEY, 'unread-count'],
      });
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
