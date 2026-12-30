import {apiClient} from '@/core/api/client';
import type {
  BroadcastCreatePayload,
  BroadcastRead,
  BroadcastUpdatePayload,
  TransportRoute,
} from './types';

export function listBroadcasts(): Promise<BroadcastRead[]> {
  return apiClient.get<BroadcastRead[]>('/broadcasts').then(r => r.data);
}

export function createBroadcast(
  payload: BroadcastCreatePayload,
): Promise<BroadcastRead> {
  return apiClient
    .post<BroadcastRead>('/broadcasts', payload)
    .then(r => r.data);
}

export function updateBroadcast(
  broadcastId: number,
  payload: BroadcastUpdatePayload,
): Promise<BroadcastRead> {
  return apiClient
    .patch<BroadcastRead>(`/broadcasts/${broadcastId}`, payload)
    .then(r => r.data);
}

export function deleteBroadcast(broadcastId: number): Promise<void> {
  return apiClient
    .delete(`/broadcasts/${broadcastId}`)
    .then(() => undefined);
}

/** Routes are used only to label/select the `route` broadcast audience. */
export function listRoutes(): Promise<TransportRoute[]> {
  return apiClient.get<TransportRoute[]>('/routes').then(r => r.data);
}
