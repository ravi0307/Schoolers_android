import {apiClient} from '@/core/api/client';
import type {
  StaffCreatePayload,
  StaffRead,
  StaffUpdatePayload,
} from './types';

/** Active staff directory read (`GET /staff`). */
export function listStaff(): Promise<StaffRead[]> {
  return apiClient.get<StaffRead[]>('/staff').then(r => r.data);
}

export function createStaff(payload: StaffCreatePayload): Promise<StaffRead> {
  return apiClient
    .post<StaffRead>('/staff', payload)
    .then(r => r.data);
}

export function updateStaff(
  staffId: number,
  payload: StaffUpdatePayload,
): Promise<StaffRead> {
  return apiClient
    .patch<StaffRead>(`/staff/${staffId}`, payload)
    .then(r => r.data);
}

/** Soft-deactivates the staff member (`DELETE /staff/{id}`, 204). */
export function deleteStaff(staffId: number): Promise<void> {
  return apiClient.delete(`/staff/${staffId}`).then(() => undefined);
}
