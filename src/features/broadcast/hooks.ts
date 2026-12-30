import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {
  BroadcastCreatePayload,
  BroadcastUpdatePayload,
} from './types';

export const broadcastKeys = {
  all: () => ['broadcasts'] as const,
  feed: () => ['broadcasts', 'feed'] as const,
  routes: () => ['transport', 'routes'] as const,
};

type BroadcastQueryClient = ReturnType<typeof useQueryClient>;

function invalidateBroadcastFeed(queryClient: BroadcastQueryClient): void {
  void queryClient.invalidateQueries({queryKey: broadcastKeys.all()});
}

export function useBroadcastFeed() {
  return useQuery({
    queryKey: broadcastKeys.feed(),
    queryFn: api.listBroadcasts,
  });
}

/** Route options for the `route` audience picker; failures stay non-blocking. */
export function useBroadcastRoutes(enabled = true) {
  return useQuery({
    queryKey: broadcastKeys.routes(),
    queryFn: api.listRoutes,
    enabled,
    retry: 1,
  });
}

export function useCreateBroadcast() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BroadcastCreatePayload) =>
      api.createBroadcast(payload),
    onSuccess: () => {
      invalidateBroadcastFeed(queryClient);
    },
  });
}

export function useUpdateBroadcast() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      broadcastId,
      payload,
    }: {
      broadcastId: number;
      payload: BroadcastUpdatePayload;
    }) => api.updateBroadcast(broadcastId, payload),
    onSuccess: () => {
      invalidateBroadcastFeed(queryClient);
    },
  });
}

export function useDeleteBroadcast() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (broadcastId: number) => api.deleteBroadcast(broadcastId),
    onSuccess: () => {
      invalidateBroadcastFeed(queryClient);
    },
  });
}
