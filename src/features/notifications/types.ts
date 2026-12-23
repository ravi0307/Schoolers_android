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
