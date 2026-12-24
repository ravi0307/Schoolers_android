import {apiClient} from '@/core/api/client';
import type {
  AcademicYear,
  Holiday,
  LeaveRequest,
  LeaveRequestCreate,
  ParentChild,
} from './types';

const BASE = '/leave';

export function listMyLeaves(): Promise<LeaveRequest[]> {
  return apiClient.get<LeaveRequest[]>(`${BASE}/mine`).then(r => r.data);
}

export function createLeaveRequest(
  payload: LeaveRequestCreate,
): Promise<LeaveRequest> {
  return apiClient.post<LeaveRequest>(BASE, payload).then(r => r.data);
}

/**
 * Supporting reads. These endpoints belong to academics/people; they live
 * here until those feature modules ship, following the attendance pattern.
 */

export function getMyChildren(): Promise<ParentChild[]> {
  return apiClient
    .get<ParentChild[]>('/parents/me/children')
    .then(r => r.data);
}

export function listAcademicYears(): Promise<AcademicYear[]> {
  return apiClient.get<AcademicYear[]>('/academic-years').then(r => r.data);
}

export function listHolidays(): Promise<Holiday[]> {
  return apiClient.get<Holiday[]>('/holidays').then(r => r.data);
}
