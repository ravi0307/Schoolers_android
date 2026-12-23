/** Contracts mirrored from `schoolers_backend/services/communication_service`. */

export interface AttachmentRead {
  attachment_id: number;
  original_name: string;
  content_type: string;
  size_bytes: number;
  download_url: string;
}

export interface ParentAnnouncement {
  broadcast_id: number;
  title: string;
  description: string;
  category: string;
  priority: string;
  publisher: string;
  published_at: string | null;
  expires_at: string | null;
  scope: string;
  class_id: number | null;
  route_id: number | null;
  student_id: number | null;
  child_name: string | null;
  attachment_indicator: boolean;
  acknowledgement_required: boolean;
  acknowledged_at: string | null;
  attachments: AttachmentRead[];
}

export interface ParentAnnouncementListResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: ParentAnnouncement[];
}

export interface AcknowledgeResult {
  broadcast_id: number;
  acknowledged_at: string;
  already_acknowledged: boolean;
}

export interface AnnouncementFilters {
  search: string;
  category: string;
  priority: string;
  read_status: string;
  sort: string;
}
