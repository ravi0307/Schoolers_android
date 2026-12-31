/**
 * Contracts mirrored from `schoolers_backend/services/communication_service`
 * broadcast schemas and the transport route list used by the audience picker.
 */

export type BroadcastScope = 'school' | 'class' | 'route' | 'pilot';
export type BroadcastDirection = 'all' | 'posted' | 'received';
export type BroadcastSort = 'newest' | 'oldest';

export type TeacherBroadcastTab = 'sent' | 'drafts' | 'received';
export type TeacherBroadcastSortKey = 'created_at' | 'published_at';
export type TeacherBroadcastSortDir = 'asc' | 'desc';
export type TeacherBroadcastFormAction = 'draft' | 'published';

export interface TeacherBroadcastSort {
  key: TeacherBroadcastSortKey;
  dir: TeacherBroadcastSortDir;
}

export interface TeacherBroadcastFilters {
  search: string;
  audience: 'all' | BroadcastScope;
  category: string;
  status: string;
  dateFrom: string;
  dateTo: string;
}

export interface TeacherBroadcastDraft {
  title: string;
  message: string;
  category: string;
  priority: string;
  scope: BroadcastScope;
  classId: string;
}

export interface TeacherBroadcastDraftErrors {
  title?: string;
  message?: string;
  classId?: string;
  scope?: string;
}

/** Minimal class shape used by labels and allowed-class filtering. */
export interface TeacherBroadcastClass {
  class_id: number;
  name?: string | null;
}

/** Query params accepted by the teacher Broadcasts stack route. */
export interface TeacherBroadcastsParams {
  tab?: TeacherBroadcastTab;
  create?: boolean;
  broadcast?: number;
}

export type TeacherBroadcastIconName =
  | 'book'
  | 'calendar'
  | 'bus'
  | 'info'
  | 'file'
  | 'bell';

export type TeacherBroadcastKpiKey =
  | 'total'
  | 'published'
  | 'drafts'
  | 'expired'
  | 'archived';

export interface BroadcastAttachment {
  attachment_id: number;
  original_name: string;
  content_type: string;
  size_bytes: number;
  download_url: string;
}

export interface BroadcastRead {
  broadcast_id: number;
  school_id: number;
  class_id: number | null;
  route_id: number | null;
  scope: BroadcastScope;
  role_name: string;
  sender_name: string;
  sender_user_id?: number | null;
  message: string;
  title?: string | null;
  description?: string | null;
  category?: string;
  priority?: string;
  publication_status?: string;
  published_at?: string | null;
  expires_at?: string | null;
  academic_year_id?: number | null;
  grade_level_id?: number | null;
  acknowledgement_required?: boolean;
  created_at: string;
  attachments?: BroadcastAttachment[];
}

export interface TransportRoute {
  route_id: number;
  name: string;
  school_id?: number;
  vehicle?: string;
  status?: string;
  driver_name?: string | null;
}

export interface BroadcastCreatePayload {
  scope: BroadcastScope;
  class_id: number | null;
  route_id?: number | null;
  message: string;
  title?: string | null;
  description?: string | null;
  category?: string;
  priority?: string;
  publication_status?: string;
  published_at?: string | null;
  expires_at?: string | null;
  academic_year_id?: number | null;
  grade_level_id?: number | null;
  acknowledgement_required?: boolean;
}

export interface BroadcastUpdatePayload {
  message?: string;
  title?: string | null;
  description?: string | null;
  category?: string;
  priority?: string;
  publication_status?: string;
  published_at?: string | null;
  expires_at?: string | null;
  academic_year_id?: number | null;
  grade_level_id?: number | null;
  acknowledgement_required?: boolean;
}

export interface BroadcastDraft {
  scope: BroadcastScope;
  classId: string;
  routeId: string;
  message: string;
}

export interface BroadcastDraftErrors {
  message?: string;
  classId?: string;
  routeId?: string;
}

export interface BroadcastFilters {
  search: string;
  audience: 'all' | BroadcastScope;
  direction: BroadcastDirection;
  from: string;
  to: string;
  sort: BroadcastSort;
}

export interface BroadcastActor {
  userId?: number | null;
  role?: string | null;
  displayName?: string | null;
  name?: string | null;
  fullName?: string | null;
  username?: string | null;
}
