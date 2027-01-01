import {apiClient} from '@/core/api/client';
import type {QueryParams} from '@/shared/communication';
import type {
  AdminNotificationRecord,
  MarkAllReadResponse,
  ParentNotificationListResponse,
  ParentNotificationRecord,
  PreferenceUpdate,
  PreferencesResponse,
  TeacherNotificationListResponse,
  TeacherNotificationRecord,
  UnreadCountResponse,
} from './types';

/**
 * Parent + teacher notification inbox endpoints. Every call is scoped by the
 * authenticated account; the client never sends a user, school or child id.
 */

// Parent inbox --------------------------------------------------------------

export async function getParentNotifications(
  params: QueryParams,
): Promise<ParentNotificationListResponse> {
  const {data} = await apiClient.get<ParentNotificationListResponse>(
    '/parent/notifications',
    {params},
  );
  return data;
}

export async function getParentNotificationDetail(
  notificationId: number,
): Promise<ParentNotificationRecord> {
  const {data} = await apiClient.get<ParentNotificationRecord>(
    `/parent/notifications/${notificationId}`,
  );
  return data;
}

export async function getParentUnreadCount(): Promise<UnreadCountResponse> {
  const {data} = await apiClient.get<UnreadCountResponse>(
    '/parent/notifications/unread-count',
  );
  return data;
}

export async function markParentNotificationRead(
  notificationId: number,
): Promise<ParentNotificationRecord> {
  const {data} = await apiClient.patch<ParentNotificationRecord>(
    `/parent/notifications/${notificationId}/read`,
  );
  return data;
}

export async function markParentNotificationUnread(
  notificationId: number,
): Promise<ParentNotificationRecord> {
  const {data} = await apiClient.patch<ParentNotificationRecord>(
    `/parent/notifications/${notificationId}/unread`,
  );
  return data;
}

export async function markAllParentNotificationsRead(
  params?: QueryParams,
): Promise<MarkAllReadResponse> {
  const {data} = await apiClient.patch<MarkAllReadResponse>(
    '/parent/notifications/read-all',
    null,
    params ? {params} : undefined,
  );
  return data;
}

export async function getParentNotificationPreferences(): Promise<PreferencesResponse> {
  const {data} = await apiClient.get<PreferencesResponse>(
    '/parent/notification-preferences',
  );
  return data;
}

export async function updateParentNotificationPreferences(
  preferences: PreferenceUpdate[],
): Promise<PreferencesResponse> {
  const {data} = await apiClient.put<PreferencesResponse>(
    '/parent/notification-preferences',
    {preferences},
  );
  return data;
}

// Teacher inbox -------------------------------------------------------------

export async function getTeacherNotifications(
  params: QueryParams,
): Promise<TeacherNotificationListResponse> {
  const {data} = await apiClient.get<TeacherNotificationListResponse>(
    '/teacher-notifications',
    {params},
  );
  return data;
}

export async function getTeacherNotificationDetail(
  notificationId: number,
): Promise<TeacherNotificationRecord> {
  const {data} = await apiClient.get<TeacherNotificationRecord>(
    `/teacher-notifications/${notificationId}`,
  );
  return data;
}

export async function getTeacherUnreadCount(): Promise<UnreadCountResponse> {
  const {data} = await apiClient.get<UnreadCountResponse>(
    '/teacher-notifications/unread-count',
  );
  return data;
}

export async function markTeacherNotificationRead(
  notificationId: number,
): Promise<TeacherNotificationRecord> {
  const {data} = await apiClient.patch<TeacherNotificationRecord>(
    `/teacher-notifications/${notificationId}/read`,
  );
  return data;
}

export async function markTeacherNotificationUnread(
  notificationId: number,
): Promise<TeacherNotificationRecord> {
  const {data} = await apiClient.patch<TeacherNotificationRecord>(
    `/teacher-notifications/${notificationId}/unread`,
  );
  return data;
}

export async function markAllTeacherNotificationsRead(): Promise<MarkAllReadResponse> {
  const {data} = await apiClient.patch<MarkAllReadResponse>(
    '/teacher-notifications/read-all',
    null,
  );
  return data;
}

// Admin notifications -------------------------------------------------------

/** School notification history sent by Master Admin (bare array response). */
export async function getSchoolNotifications(
  schoolId: number,
): Promise<AdminNotificationRecord[]> {
  const {data} = await apiClient.get<AdminNotificationRecord[]>(
    `/notifications/school/${schoolId}`,
  );
  return data;
}

export async function markSchoolNotificationRead(
  notificationId: number,
): Promise<AdminNotificationRecord> {
  const {data} = await apiClient.patch<AdminNotificationRecord>(
    `/notifications/${notificationId}/read`,
  );
  return data;
}
