import {apiClient} from '@/core/api/client';
import type {
  ParentAttendanceRecord,
  ParentAttendanceListResponse,
  ParentAttendanceFilters,
  AttendanceSheetRow,
  AttendanceRangeRead,
  AttendanceHistoryRecord,
  AttendanceCorrectionRequest,
  AttendanceCorrectionCreate,
  AttendanceCorrectionDecision,
  StaffAttendanceRecord,
  StaffAttendanceMarkBulk,
} from './types';

const BASE = '/attendance';

/**
 * Parent attendance (read-only)
 */
export function getParentAttendance(
  params: ParentAttendanceFilters,
): Promise<ParentAttendanceListResponse> {
  return apiClient.get<ParentAttendanceListResponse>(`${BASE}`, {params}).then(r => r.data);
}

export function getParentAttendanceById(
  attendanceId: number,
): Promise<ParentAttendanceRecord> {
  return apiClient.get<ParentAttendanceRecord>(`${BASE}/${attendanceId}`).then(r => r.data);
}

/**
 * Teacher attendance workflow
 */
export function saveAttendanceSession(
  payload: {
    class_id: number;
    date: string;
    subject_id: number | null;
    entries: {student_id: number; status: 'Present' | 'Absent' | 'Unmarked'}[];
  },
): Promise<{session_id: number; workflow_status: string; rows: AttendanceSheetRow[]}> {
  return apiClient.post(`${BASE}/sessions`, payload).then(r => r.data);
}

export function submitAttendanceSession(
  sessionId: number,
): Promise<{session_id: number; workflow_status: string}> {
  return apiClient.post(`${BASE}/sessions/${sessionId}/submit`).then(r => r.data);
}

export function getClassAttendanceSheet(
  classId: number,
  date: string,
): Promise<AttendanceSheetRow[]> {
  return apiClient.get<AttendanceSheetRow[]>(`${BASE}/classes/${classId}/sheet`, {
    params: {date},
  }).then(r => r.data);
}

export function getClassAttendanceRange(
  classId: number,
  dateFrom: string,
  dateTo: string,
): Promise<AttendanceRangeRead> {
  return apiClient
    .get<AttendanceRangeRead>(`${BASE}/classes/${classId}/range`, {
      params: {date_from: dateFrom, date_to: dateTo},
    })
    .then(r => r.data);
}

export function getClassAttendanceSummary(
  classId: number,
  date: string,
): Promise<{class_id: number; date: string; present: number; absent: number; total: number}> {
  return apiClient
    .get(`${BASE}/class/${classId}/summary`, {params: {date}})
    .then(r => r.data);
}

export function getAttendanceHistory(
  params: {
    student_id: number;
    class_id?: number;
    date_from?: string;
    date_to?: string;
  },
): Promise<AttendanceHistoryRecord[]> {
  return apiClient.get<AttendanceHistoryRecord[]>(`${BASE}/history`, {params}).then(r => r.data);
}

export function getAttendanceCorrections(
  status?: string,
): Promise<AttendanceCorrectionRequest[]> {
  return apiClient
    .get<AttendanceCorrectionRequest[]>(`${BASE}/corrections`, {
      params: status ? {status} : undefined,
    })
    .then(r => r.data);
}

export function requestAttendanceCorrection(
  payload: AttendanceCorrectionCreate,
): Promise<{request_id: number; status: string}> {
  return apiClient.post(`${BASE}/corrections`, payload).then(r => r.data);
}

export function decideAttendanceCorrection(
  requestId: number,
  payload: AttendanceCorrectionDecision,
): Promise<{request_id: number; status: string}> {
  return apiClient
    .post(`${BASE}/corrections/${requestId}/decide`, payload)
    .then(r => r.data);
}

/**
 * Staff attendance (admin)
 */
export function markStaffAttendance(
  payload: StaffAttendanceMarkBulk,
): Promise<StaffAttendanceRecord[]> {
  return apiClient.post<StaffAttendanceRecord[]>(`${BASE}/staff/mark`, payload).then(r => r.data);
}

export function getStaffAttendance(
  params: {
    date_from?: string;
    date_to?: string;
    staff_id?: number;
    latest_only?: boolean;
  },
): Promise<StaffAttendanceRecord[]> {
  return apiClient.get<StaffAttendanceRecord[]>(`${BASE}/staff`, {params}).then(r => r.data);
}