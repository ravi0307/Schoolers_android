import {apiClient} from '@/core/api/client';
import type {
  AcademicYear,
  AttendanceCorrectionCreate,
  AttendanceCorrectionDecision,
  AttendanceCorrectionRequest,
  AttendanceHistoryRecord,
  AttendanceRangeRead,
  AttendanceSessionCreate,
  AttendanceSheetRow,
  ClassAttendanceSummary,
  ClassRecord,
  ClassStudent,
  Holiday,
  LeaveRequest,
  ParentAttendanceFilters,
  ParentAttendanceRecord,
  ParentChild,
  StaffAttendanceMarkBulk,
  StaffAttendanceRecord,
  StaffRecord,
  TeacherResponsibilities,
} from './types';

const BASE = '/attendance';

/**
 * Parent / student attendance reads
 */

export function getParentAttendance(
  filters: ParentAttendanceFilters,
): Promise<ParentAttendanceRecord[]> {
  return apiClient
    .get<ParentAttendanceRecord[]>(BASE, {
      params: {
        student_id: filters.student_id,
        ...(filters.date_from ? {date_from: filters.date_from} : {}),
        ...(filters.date_to ? {date_to: filters.date_to} : {}),
      },
    })
    .then(r => r.data);
}

/**
 * Teacher attendance workflow
 */

export function saveAttendanceSession(
  payload: AttendanceSessionCreate,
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
  return apiClient
    .get<AttendanceSheetRow[]>(`${BASE}/classes/${classId}/sheet`, {params: {date}})
    .then(r => r.data);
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
): Promise<ClassAttendanceSummary> {
  return apiClient
    .get<ClassAttendanceSummary>(`${BASE}/class/${classId}/summary`, {params: {date}})
    .then(r => r.data);
}

export function getAttendanceHistory(params: {
  student_id: number;
  class_id?: number;
  date_from?: string;
  date_to?: string;
}): Promise<AttendanceHistoryRecord[]> {
  return apiClient
    .get<AttendanceHistoryRecord[]>(`${BASE}/history`, {
      params: {
        student_id: params.student_id,
        ...(params.class_id != null ? {class_id: params.class_id} : {}),
        ...(params.date_from ? {date_from: params.date_from} : {}),
        ...(params.date_to ? {date_to: params.date_to} : {}),
      },
    })
    .then(r => r.data);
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

export function getStaffAttendance(params: {
  date_from?: string;
  date_to?: string;
  staff_id?: number;
  latest_only?: boolean;
}): Promise<StaffAttendanceRecord[]> {
  return apiClient
    .get<StaffAttendanceRecord[]>(`${BASE}/staff`, {params})
    .then(r => r.data);
}

/**
 * Supporting reads used by the attendance screens (no dedicated feature module
 * exists for these yet, so they live here until academics/leave/people land).
 */

export function listAcademicYears(): Promise<AcademicYear[]> {
  return apiClient.get<AcademicYear[]>('/academic-years').then(r => r.data);
}

export function listHolidays(): Promise<Holiday[]> {
  return apiClient.get<Holiday[]>('/holidays').then(r => r.data);
}

export function listMyLeaves(): Promise<LeaveRequest[]> {
  return apiClient.get<LeaveRequest[]>('/leave/mine').then(r => r.data);
}

export function getMyChildren(): Promise<ParentChild[]> {
  return apiClient.get<ParentChild[]>('/parents/me/children').then(r => r.data);
}

export function listClasses(): Promise<ClassRecord[]> {
  return apiClient.get<ClassRecord[]>('/classes').then(r => r.data);
}

export function getMyTeacherResponsibilities(): Promise<TeacherResponsibilities> {
  return apiClient
    .get<TeacherResponsibilities>('/teachers/me/responsibilities')
    .then(r => r.data);
}

export function listStaff(): Promise<StaffRecord[]> {
  return apiClient.get<StaffRecord[]>('/staff').then(r => r.data);
}

/**
 * Flat roster for a class. The `/students` endpoint is paginated
 * (`{students, total, page, page_size}`); walk every page like the web client.
 */
export async function listClassStudents(classId: number): Promise<ClassStudent[]> {
  const pageSize = 100;
  let page = 1;
  let students: ClassStudent[] = [];
  let total = Infinity;

  while (students.length < total) {
    const {data} = await apiClient.get<{
      students?: ClassStudent[];
      total?: number;
    }>('/students', {params: {class_id: classId, page, page_size: pageSize}});
    if (Array.isArray(data)) {
      return data as unknown as ClassStudent[];
    }
    const batch = data?.students || [];
    students = students.concat(batch);
    total = typeof data?.total === 'number' ? data.total : students.length;
    if (!batch.length) break;
    page += 1;
  }

  return students;
}
