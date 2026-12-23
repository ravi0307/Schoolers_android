import {apiClient} from '@/core/api/client';
import type {QueryParams} from '@/shared/communication';
import type {
  AcknowledgeResult,
  ParentAnnouncement,
  ParentAnnouncementListResponse,
} from './types';

/**
 * Parent announcements endpoints. Every call is scoped by the server to the
 * authenticated parent, their school and their linked children; the client
 * never supplies a school, parent or student id.
 */

export async function getParentAnnouncements(
  params: QueryParams,
): Promise<ParentAnnouncementListResponse> {
  const {data} = await apiClient.get<ParentAnnouncementListResponse>(
    '/parent/announcements',
    {params},
  );
  return data;
}

export async function getParentAnnouncementDetail(
  broadcastId: number,
): Promise<ParentAnnouncement> {
  const {data} = await apiClient.get<ParentAnnouncement>(
    `/parent/announcements/${broadcastId}`,
  );
  return data;
}

export async function acknowledgeParentAnnouncement(
  broadcastId: number,
): Promise<AcknowledgeResult> {
  const {data} = await apiClient.post<AcknowledgeResult>(
    `/parent/announcements/${broadcastId}/acknowledge`,
    null,
  );
  return data;
}
