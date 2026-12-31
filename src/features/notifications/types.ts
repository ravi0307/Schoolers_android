/** Contracts mirrored from `schoolers_backend/services/communication_service`. */

export interface NotificationRecordBase {
  notification_id: number;
  category: string;
  title: string;
  message: string;
  priority: string;
  source_module: string;
  source_type: string | null;
  created_at: string;
  read_at: string | null;
  deep_link: string | null;
}

export interface ParentNotificationRecord extends NotificationRecordBase {
  student_id: number | null;
  child_name: string | null;
}

export interface TeacherNotificationRecord extends NotificationRecordBase {
  source_event_key: string | null;
}

export interface NotificationListResponse<T extends NotificationRecordBase> {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: T[];
}

export type ParentNotificationListResponse =
  NotificationListResponse<ParentNotificationRecord>;
export type TeacherNotificationListResponse =
  NotificationListResponse<TeacherNotificationRecord>;

export interface UnreadCountResponse {
  count: number;
}

export interface MarkAllReadResponse {
  updated: number;
}

export interface NotificationFilters {
  search: string;
  category: string;
  priority: string;
  read_status: string;
  sort: string;
}

// Parent notification preferences ------------------------------------------

export type DeliveryChannel = 'in_app' | 'email' | 'sms' | 'push';

export interface ChannelAvailability {
  available: boolean;
  reason?: string | null;
}

export interface PreferenceEntry {
  category: string;
  channel: DeliveryChannel;
  enabled: boolean;
  available: boolean;
  reason?: string | null;
  mandatory: boolean;
}

export interface PreferencesResponse {
  channels: Record<string, ChannelAvailability>;
  preferences: PreferenceEntry[];
}

export interface PreferenceUpdate {
  category: string;
  channel: DeliveryChannel;
  enabled: boolean;
}

export interface PreferencesUpdate {
  preferences: PreferenceUpdate[];
}

/** Local editing state keyed by `${category}:${channel}`. */
export type PreferenceDraft = Record<string, boolean>;

// Admin notifications -------------------------------------------------------

/**
 * School notification contract mirrored from
 * `schoolers_backend/services/notifications_service/schemas.py`.
 * Legacy/web-compatible fields stay optional so older rows still render.
 */
export interface AdminNotificationRecord {
  notification_id: number;
  school_id: number;
  type: string;
  message: string;
  status: string;
  sent_at: string | null;
  email_recipients?: string[];
  title?: string | null;
  sender?: string | null;
  is_read?: boolean;
  read?: boolean;
  read_at?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
  timestamp?: string | null;
  date?: string | null;
}

export type AdminNotificationReadStatus = 'Read' | 'Unread';
export type AdminNotificationSort = 'newest' | 'oldest';

export interface AdminNotificationFilters {
  search: string;
  category: string;
  readStatus: '' | AdminNotificationReadStatus;
  from: string;
  to: string;
  sort: AdminNotificationSort;
  /**
   * When set, the list uses the exact same seven-day membership rule as the
   * Recent summary card (`isWithinLastNDays`), so undated records are excluded
   * and both surfaces always show the same records.
   */
  recentOnly: boolean;
}

export interface AdminNotificationSummary {
  total: number;
  unread: number;
  read: number;
  recent: number;
}

export interface MarkAllAdminNotificationsResult {
  total: number;
  updated: number;
  failed: number;
}
