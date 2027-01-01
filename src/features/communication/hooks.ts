import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {QueryParams} from '@/shared/communication';
import * as notificationsApi from '@/features/notifications/api';
import type {MarkAllReadResponse} from '@/features/notifications/types';
import * as api from './api';
import type {
  CommunicationChild,
  CommunicationFeed,
  CommunicationSummary,
  EventList,
} from './types';
import {
  communicationKeys,
  parentNotificationKeys,
} from './queryKeys';

export function useCommunicationChildren() {
  return useQuery<CommunicationChild[]>({
    queryKey: communicationKeys.children(),
    queryFn: () => api.getCommunicationChildren(),
  });
}

export function useParentCommunicationSummary(
  params: QueryParams,
  enabled = true,
) {
  return useQuery<CommunicationSummary>({
    queryKey: communicationKeys.summary(params),
    queryFn: () => api.getParentCommunicationSummary(params),
    enabled,
  });
}

export function useParentCommunicationFeed(
  params: QueryParams,
  enabled = true,
) {
  return useQuery<CommunicationFeed>({
    queryKey: communicationKeys.feed(params),
    queryFn: () => api.getParentCommunicationFeed(params),
    enabled,
  });
}

export function useParentEvents(params: QueryParams, enabled = true) {
  return useQuery<EventList>({
    queryKey: communicationKeys.events(params),
    queryFn: () => api.getParentEvents(params),
    enabled,
  });
}

/**
 * Marks all notifications for the selected child (or all linked children when
 * `student_id` is omitted) as read. Refreshes the communication summary and
 * feed queries (including important notices) plus the parent notification
 * inbox queries so unread counts update immediately. Also invalidates cached
 * notification detail records so they reflect the read state.
 */
export function useMarkAllCommunicationRead() {
  const queryClient = useQueryClient();
  return useMutation<MarkAllReadResponse, unknown, QueryParams>({
    mutationFn: params =>
      notificationsApi.markAllParentNotificationsRead(params),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.summaryRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: communicationKeys.feedRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.listRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.unreadCount(),
      });
      // Invalidate cached notification detail records so they reflect read state
      void queryClient.invalidateQueries({
        queryKey: parentNotificationKeys.detailRoot(),
      });
    },
  });
}
