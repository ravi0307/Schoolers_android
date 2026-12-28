import {apiClient} from '@/core/api/client';
import type {
  AcademicYear,
  ParentChild,
  Period,
  SchoolClass,
  Subject,
  Teacher,
  TeacherResponsibilities,
  TeacherTimetableDay,
  TeacherTimetableWeek,
  TimetableAcademicEvent,
  TimetableClearResult,
  TimetableCopyResult,
  TimetableCreatePeriodPayload,
  TimetableDateRead,
  TimetableDeleteResult,
  TimetableEntry,
  TimetableEntryUpdatePayload,
  TimetableWeek,
} from './types';

const BASE = '/timetable';

/**
 * Read endpoints. `weekStart` / `day` are optional on week reads (the server
 * defaults to the current week); the day reads always require a date.
 */
export function getClassTimetable(classId: number): Promise<TimetableEntry[]> {
  return apiClient.get<TimetableEntry[]>(`${BASE}/class/${classId}`).then(r => r.data);
}

export function getClassTimetableWeek(
  classId: number,
  weekStart?: string,
): Promise<TimetableWeek> {
  return apiClient
    .get<TimetableWeek>(`${BASE}/class/${classId}/week`, {
      params: weekStart ? {week_start: weekStart} : undefined,
    })
    .then(r => r.data);
}

export function getClassTimetableDay(
  classId: number,
  day: string,
): Promise<TimetableDateRead> {
  return apiClient
    .get<TimetableDateRead>(`${BASE}/class/${classId}/day`, {params: {day}})
    .then(r => r.data);
}

export function getTeacherWeek(weekStart?: string): Promise<TeacherTimetableWeek> {
  return apiClient
    .get<TeacherTimetableWeek>(`${BASE}/teacher/me/week`, {
      params: weekStart ? {week_start: weekStart} : undefined,
    })
    .then(r => r.data);
}

export function getTeacherDay(day: string): Promise<TeacherTimetableDay> {
  return apiClient
    .get<TeacherTimetableDay>(`${BASE}/teacher/me/day`, {params: {day}})
    .then(r => r.data);
}

/** Admin writes. */
export function createWeekPeriod(
  classId: number,
  payload: TimetableCreatePeriodPayload,
): Promise<TimetableEntry[]> {
  return apiClient
    .post<TimetableEntry[]>(`${BASE}/class/${classId}/period`, payload)
    .then(r => r.data);
}

export function clearClassSchedule(
  classId: number,
): Promise<TimetableClearResult> {
  return apiClient
    .delete<TimetableClearResult>(`${BASE}/class/${classId}/schedule`)
    .then(r => r.data);
}

export function copyClassSchedule(
  classId: number,
  sourceClassId: number,
): Promise<TimetableCopyResult> {
  return apiClient
    .post<TimetableCopyResult>(
      `${BASE}/class/${classId}/copy-from/${sourceClassId}`,
    )
    .then(r => r.data);
}

export function updateEntry(
  entryId: number,
  payload: TimetableEntryUpdatePayload,
): Promise<TimetableEntry> {
  return apiClient
    .patch<TimetableEntry>(`${BASE}/entry/${entryId}`, payload)
    .then(r => r.data);
}

export function clearOverride(entryId: number): Promise<TimetableEntry> {
  return apiClient
    .patch<TimetableEntry>(`${BASE}/entry/${entryId}/clear-override`)
    .then(r => r.data);
}

export function deleteEntry(entryId: number): Promise<TimetableDeleteResult> {
  return apiClient
    .delete<TimetableDeleteResult>(`${BASE}/entry/${entryId}`)
    .then(r => r.data);
}

/**
 * Supporting read endpoints (academics / people). They live here following the
 * existing attendance/leave pattern until those feature modules ship.
 */
export function getMyChildren(): Promise<ParentChild[]> {
  return apiClient.get<ParentChild[]>('/parents/me/children').then(r => r.data);
}

export function listAcademicYears(): Promise<AcademicYear[]> {
  return apiClient.get<AcademicYear[]>('/academic-years').then(r => r.data);
}

export function listClasses(): Promise<SchoolClass[]> {
  return apiClient.get<SchoolClass[]>('/classes').then(r => r.data);
}

export function listSubjects(): Promise<Subject[]> {
  return apiClient.get<Subject[]>('/subjects').then(r => r.data);
}

export function listPeriods(): Promise<Period[]> {
  return apiClient.get<Period[]>('/periods').then(r => r.data);
}

export function listTeachers(): Promise<Teacher[]> {
  return apiClient.get<Teacher[]>('/teachers').then(r => r.data);
}

export function getMyTeacherResponsibilities(): Promise<TeacherResponsibilities> {
  return apiClient
    .get<TeacherResponsibilities>('/teachers/me/responsibilities')
    .then(r => r.data);
}

export function listAcademicEvents(
  yearId: string | number,
): Promise<TimetableAcademicEvent[]> {
  return apiClient
    .get<TimetableAcademicEvent[]>('/academic-events', {
      params: yearId ? {year_id: yearId} : undefined,
    })
    .then(r => r.data);
}
