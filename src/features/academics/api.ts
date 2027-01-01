import {apiClient} from '@/core/api/client';
import type {
  AcademicPeriod,
  AcademicYear,
  ClassCreatePayload,
  ClassSubject,
  ClassUpdatePayload,
  Holiday,
  HolidayConflicts,
  HolidayCreatePayload,
  ExaminationType,
  GradeLevel,
  HolidayUpdatePayload,
  SchoolClass,
  StudentsPage,
  Subject,
  SubjectCreatePayload,
  SubjectUpdatePayload,
  TeacherRead,
} from './types';

// ===== Classes =====

export function listClasses(): Promise<SchoolClass[]> {
  return apiClient.get<SchoolClass[]>('/classes').then(r => r.data);
}

export function createClass(payload: ClassCreatePayload): Promise<SchoolClass> {
  return apiClient.post<SchoolClass>('/classes', payload).then(r => r.data);
}

export function updateClass(
  id: number,
  payload: ClassUpdatePayload,
): Promise<SchoolClass> {
  return apiClient.patch<SchoolClass>(`/classes/${id}`, payload).then(r => r.data);
}

export function deleteClass(id: number): Promise<void> {
  return apiClient.delete(`/classes/${id}`).then(() => undefined);
}

// ===== Subjects =====

export function listSubjects(): Promise<Subject[]> {
  return apiClient.get<Subject[]>('/subjects').then(r => r.data);
}

export function createSubject(payload: SubjectCreatePayload): Promise<Subject> {
  return apiClient.post<Subject>('/subjects', payload).then(r => r.data);
}

export function updateSubject(
  id: number,
  payload: SubjectUpdatePayload,
): Promise<Subject> {
  return apiClient.patch<Subject>(`/subjects/${id}`, payload).then(r => r.data);
}

export function activateSubject(id: number): Promise<Subject> {
  return apiClient.patch<Subject>(`/subjects/${id}/activate`).then(r => r.data);
}

export function deactivateSubject(id: number): Promise<Subject> {
  return apiClient.patch<Subject>(`/subjects/${id}/deactivate`).then(r => r.data);
}

// ===== Holidays =====

export function listHolidays(params?: {year_id?: number}): Promise<Holiday[]> {
  return apiClient
    .get<Holiday[]>('/holidays', {
      params: params || undefined,
    })
    .then(r => r.data);
}

export function holidayConflicts(params: {
  start_date: string;
  end_date: string;
  exclude_holiday_id?: number;
}): Promise<HolidayConflicts> {
  return apiClient
    .get<HolidayConflicts>('/holidays/conflicts', {params})
    .then(r => r.data);
}

export function createHoliday(payload: HolidayCreatePayload): Promise<Holiday[]> {
  return apiClient.post<Holiday[]>('/holidays', payload).then(r => r.data);
}

export function updateHoliday(
  id: number,
  payload: HolidayUpdatePayload,
): Promise<Holiday[]> {
  return apiClient.patch<Holiday[]>(`/holidays/${id}`, payload).then(r => r.data);
}

export function deleteHoliday(id: number): Promise<void> {
  return apiClient.delete(`/holidays/${id}`).then(() => undefined);
}

// ===== Supporting reads =====

export function listClassOfferings(classId: number): Promise<ClassSubject[]> {
  return apiClient.get<ClassSubject[]>(`/classes/${classId}/subjects`).then(r => r.data);
}

export function listStudents(params: {
  class_id?: number;
  search?: string;
  page?: number;
  page_size?: number;
  attendance_date?: string;
  include_inactive?: boolean;
}): Promise<StudentsPage> {
  return apiClient
    .get<StudentsPage>('/students', {params})
    .then(r => r.data);
}

export function listTeachers(): Promise<TeacherRead[]> {
  return apiClient.get<TeacherRead[]>('/teachers').then(r => r.data);
}

export function listAcademicYears(): Promise<AcademicYear[]> {
  return apiClient.get<AcademicYear[]>('/academic-years').then(r => r.data);
}

export function listAcademicPeriods(yearId: number): Promise<AcademicPeriod[]> {
  return apiClient
    .get<AcademicPeriod[]>('/academic-periods', {params: {year_id: yearId}})
    .then(r => r.data);
}

export function listExaminationTypes(): Promise<ExaminationType[]> {
  return apiClient.get<ExaminationType[]>('/examination-types').then(r => r.data);
}

export function listGradeLevels(scaleId: number): Promise<GradeLevel[]> {
  return apiClient
    .get<GradeLevel[]>(`/grade-scales/${scaleId}/levels`)
    .then(r => r.data);
}
