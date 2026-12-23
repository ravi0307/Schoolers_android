import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {QueryParams} from '@/shared/communication';
import * as announcementsApi from './api';
import type {
  AcknowledgeResult,
  ParentAnnouncement,
  ParentAnnouncementListResponse,
} from './types';

export const PARENT_ANNOUNCEMENTS_QUERY_KEY = 'parent-announcements';
export const PARENT_ANNOUNCEMENT_DETAIL_QUERY_KEY = 'parent-announcement-detail';

export function useParentAnnouncements(params: QueryParams) {
  return useQuery<ParentAnnouncementListResponse>({
    queryKey: [PARENT_ANNOUNCEMENTS_QUERY_KEY, params],
    queryFn: () => announcementsApi.getParentAnnouncements(params),
  });
}

export function useParentAnnouncementDetail(broadcastId: number | null) {
  return useQuery<ParentAnnouncement>({
    queryKey: [PARENT_ANNOUNCEMENT_DETAIL_QUERY_KEY, broadcastId],
    queryFn: () =>
      announcementsApi.getParentAnnouncementDetail(broadcastId as number),
    enabled: broadcastId !== null,
  });
}

export function useAcknowledgeAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation<AcknowledgeResult, unknown, number>({
    mutationFn: broadcastId =>
      announcementsApi.acknowledgeParentAnnouncement(broadcastId),
    onSuccess: (_result, broadcastId) => {
      void queryClient.invalidateQueries({
        queryKey: [PARENT_ANNOUNCEMENT_DETAIL_QUERY_KEY, broadcastId],
      });
      void queryClient.invalidateQueries({
        queryKey: [PARENT_ANNOUNCEMENTS_QUERY_KEY],
      });
    },
  });
}
