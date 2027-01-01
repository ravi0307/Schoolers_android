/**
 * Parent communication contracts mirrored from
 * `schoolers_backend/services/communication_service/schemas.py`.
 */

export type CommunicationItemType = 'announcement' | 'notification';

export interface CommunicationItem {
  id: number;
  type: CommunicationItemType;
  category: string;
  priority: string;
  title: string;
  description: string;
  sender: string | null;
  created_at: string | null;
  student_id: number | null;
  child_name: string | null;
  read: boolean;
  attachment_indicator: boolean;
  acknowledgement_required: boolean;
  acknowledged: boolean;
  deep_link: string | null;
}

export interface CommunicationFeed {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: CommunicationItem[];
}

export interface CommunicationSummary {
  total_announcements: number;
  unread_notifications: number;
  important_updates: number;
  upcoming_events: number;
}

export type UpcomingEventSource = 'academic_event' | 'holiday';

export interface UpcomingEvent {
  id: number;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  end_date: string;
  source: UpcomingEventSource;
}

export interface EventList {
  items: UpcomingEvent[];
}

export interface CommunicationChild {
  student_id: number;
  school_id: number;
  class_id: number;
  class_name: string | null;
  admission_no: string;
  name: string;
  photo_url: string | null;
}

export type FeedTabKey = 'all' | 'announcements' | 'notifications' | 'important';

export interface FeedTab {
  key: FeedTabKey;
  label: string;
}
