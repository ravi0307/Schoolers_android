/**
 * Shared query keys for parent communication and notifications.
 * Neutral module to avoid circular imports between features.
 */

export const COMMUNICATION_QUERY_KEY = 'parent-communication';

export const communicationKeys = {
  all: () => [COMMUNICATION_QUERY_KEY] as const,
  children: () => [COMMUNICATION_QUERY_KEY, 'children'] as const,
  summaryRoot: () => [COMMUNICATION_QUERY_KEY, 'summary'] as const,
  summary: (params: Record<string, unknown>) =>
    [COMMUNICATION_QUERY_KEY, 'summary', params] as const,
  feedRoot: () => [COMMUNICATION_QUERY_KEY, 'feed'] as const,
  feed: (params: Record<string, unknown>) =>
    [COMMUNICATION_QUERY_KEY, 'feed', params] as const,
  eventsRoot: () => [COMMUNICATION_QUERY_KEY, 'events'] as const,
  events: (params: Record<string, unknown>) =>
    [COMMUNICATION_QUERY_KEY, 'events', params] as const,
};

export const PARENT_NOTIFICATIONS_QUERY_KEY = 'parent-notifications';

export const parentNotificationKeys = {
  list: (params: Record<string, unknown>) =>
    [PARENT_NOTIFICATIONS_QUERY_KEY, 'list', params] as const,
  listRoot: () => [PARENT_NOTIFICATIONS_QUERY_KEY, 'list'] as const,
  detail: (notificationId: number | null) =>
    [PARENT_NOTIFICATIONS_QUERY_KEY, 'detail', notificationId] as const,
  detailRoot: () => [PARENT_NOTIFICATIONS_QUERY_KEY, 'detail'] as const,
  unreadCount: () => [PARENT_NOTIFICATIONS_QUERY_KEY, 'unread-count'] as const,
};

export const PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY =
  'parent-notification-preferences';

export const parentNotificationPreferencesKeys = {
  root: () => [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY] as const,
};