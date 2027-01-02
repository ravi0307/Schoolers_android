import {useQuery} from '@tanstack/react-query';
import * as api from './api';
import type {
  ParentExamSchedule,
  ParentMarksFilters,
  ParentMarksRead,
  ParentReportCard,
  ParentStudentMarksDetail,
  ParentChild,
} from './types';

/** Query keys for parent marks module. */
export const parentMarksKeys = {
  all: ['parent-marks'] as const,
  list: (filters: ParentMarksFilters) => [...parentMarksKeys.all, 'list', filters] as const,
  detail: (examId: number, studentId: number) =>
    [...parentMarksKeys.all, 'detail', examId, studentId] as const,
  reportCard: (studentId: number, yearId?: number | null) =>
    [...parentMarksKeys.all, 'reportCard', studentId, yearId ?? 'current'] as const,
  examSchedule: (studentId: number, yearId?: number | null) =>
    [...parentMarksKeys.all, 'examSchedule', studentId, yearId ?? 'current'] as const,
  children: () => [...parentMarksKeys.all, 'children'] as const,
};

/**
 * Hook for fetching parent marks (examination list with child marks).
 */
export function useParentMarks(filters: ParentMarksFilters = {}) {
  return useQuery({
    queryKey: parentMarksKeys.list(filters),
    queryFn: () => api.parentMarks(filters),
    retry: 1,
  });
}

/**
 * Hook for fetching detailed marks for a student in an examination.
 */
export function useParentStudentMarksDetail(
  examId: number | null,
  studentId: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: parentMarksKeys.detail(examId ?? -1, studentId ?? -1),
    queryFn: () => api.parentStudentMarksDetail(examId!, studentId!),
    enabled: enabled && examId != null && studentId != null && Number.isFinite(examId) && Number.isFinite(studentId),
    retry: 1,
  });
}

/**
 * Hook for fetching a student's report card.
 */
export function useParentReportCard(
  studentId: number | null,
  yearId: number | null = null,
  enabled = true,
) {
  return useQuery({
    queryKey: parentMarksKeys.reportCard(studentId ?? -1, yearId),
    queryFn: () => api.parentReportCard(studentId!, yearId ?? undefined),
    enabled: enabled && studentId != null && Number.isFinite(studentId),
    retry: 1,
  });
}

/**
 * Hook for fetching a student's exam schedule.
 */
export function useParentExamSchedule(
  studentId: number | null,
  yearId: number | null = null,
  enabled = true,
) {
  return useQuery({
    queryKey: parentMarksKeys.examSchedule(studentId ?? -1, yearId),
    queryFn: () => api.parentExamSchedule(studentId!, yearId ?? undefined),
    enabled: enabled && studentId != null && Number.isFinite(studentId),
    retry: 1,
  });
}

/**
 * Hook for fetching parent's children (for filter dropdown).
 */
export function useParentChildren(enabled = true) {
  return useQuery({
    queryKey: parentMarksKeys.children(),
    queryFn: api.parentChildren,
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

/**
 * Re-export types for convenience.
 */
export type {
  ParentMarksRead,
  ParentMarksFilters,
  ParentStudentMarksDetail,
  ParentReportCard,
  ParentExamSchedule,
  ParentChild,
};