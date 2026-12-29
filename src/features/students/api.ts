import {apiClient} from '@/core/api/client';
import type {
  StudentCreatePayload,
  StudentListParams,
  StudentRead,
  StudentsPage,
  StudentsSummary,
  StudentUpdatePayload,
} from './types';

/** Raw paginated student directory read (`GET /students`). */
export function listStudentsPage(
  params: StudentListParams & {page?: number; page_size?: number},
): Promise<StudentsPage> {
  return apiClient
    .get<StudentsPage>('/students', {params})
    .then(r => r.data);
}

/**
 * Walk every page of `GET /students` and return one flat list, mirroring the
 * web `peopleApi.listStudents` helper (100-row batches plus a defensive page
 * guard). The admin directory requests `include_inactive: true` so inactive
 * students remain visible to the Status filter.
 */
export async function listAllStudents(
  params: StudentListParams = {},
): Promise<StudentRead[]> {
  const pageSize = 100;
  let page = 1;
  let students: StudentRead[] = [];
  let total = Infinity;
  while (students.length < total) {
    const data = (await listStudentsPage({
      ...params,
      page,
      page_size: pageSize,
    })) as StudentsPage | StudentRead[];
    if (Array.isArray(data)) {
      return data;
    }
    const batch = data?.students || [];
    students = students.concat(batch);
    total = typeof data?.total === 'number' ? data.total : students.length;
    if (!batch.length) {
      break;
    }
    page += 1;
    if (page > 1000) {
      break; // defensive guard against a misbehaving server
    }
  }
  return students;
}

export function getStudentsSummary(params: {
  date?: string;
} = {}): Promise<StudentsSummary> {
  return apiClient
    .get<StudentsSummary>('/students/summary', {params})
    .then(r => r.data);
}

export function createStudent(
  payload: StudentCreatePayload,
): Promise<StudentRead> {
  return apiClient
    .post<StudentRead>('/students', payload)
    .then(r => r.data);
}

export function updateStudent(
  studentId: number,
  payload: StudentUpdatePayload,
): Promise<StudentRead> {
  return apiClient
    .patch<StudentRead>(`/students/${studentId}`, payload)
    .then(r => r.data);
}
