import {apiClient} from '@/core/api/client';
import type {
  ParentChild,
  ParentMarksFilters,
  ParentMarksRead,
  ParentReportCard,
  ParentStudentMarksDetail,
  ParentExamSchedule,
} from './types';

const PARENT_MARKS_FILTERS = [
  'year_id',
  'period_id',
  'type_id',
  'class_id',
  'subject_id',
  'status',
  'child_id',
] as const;

/**
 * Parent-scoped examination/marks list. The server derives scope from the
 * JWT; only the documented read filters are forwarded.
 */
export function parentMarks(filters: ParentMarksFilters = {}): Promise<ParentMarksRead> {
  const params: Record<string, string | number> = {};
  for (const key of PARENT_MARKS_FILTERS) {
    const value = filters?.[key];
    if (value !== null && value !== undefined && value !== '') {
      params[key] = value;
    }
  }
  return apiClient
    .get<ParentMarksRead>('/parent/marks', {params})
    .then(r => r.data);
}

/**
 * Detailed marks for a specific student in a specific examination.
 */
export function parentStudentMarksDetail(
  examId: number,
  studentId: number,
): Promise<ParentStudentMarksDetail> {
  return apiClient
    .get<ParentStudentMarksDetail>(`/parent/marks/${examId}/student/${studentId}`)
    .then(r => r.data);
}

/**
 * Report card for a student.
 */
export function parentReportCard(
  studentId: number,
  yearId?: number | null,
): Promise<ParentReportCard> {
  return apiClient
    .get<ParentReportCard>(`/parent/report/${studentId}`, {
      params: yearId ? {year_id: yearId} : undefined,
    })
    .then(r => r.data);
}

/**
 * Exam schedule for a student.
 */
export function parentExamSchedule(
  studentId: number,
  yearId?: number | null,
): Promise<ParentExamSchedule> {
  return apiClient
    .get<ParentExamSchedule>(`/parent/exams/${studentId}`, {
      params: yearId ? {year_id: yearId} : undefined,
    })
    .then(r => r.data);
}

/**
 * List of children for the parent (for filter dropdown).
 */
export function parentChildren(): Promise<ParentChild[]> {
  return apiClient
    .get<ParentChild[]>('/parents/me/children')
    .then(r => r.data);
}