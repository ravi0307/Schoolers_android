import {useMutation, useQuery} from '@tanstack/react-query';
import * as api from './api';
import type {
  CreateMarkCorrectionRequestPayload,
  CreateSessionMarkPayload,
  ExamResultsListingParams,
  TeacherExaminationFilters,
  UpdateSessionMarkPayload,
} from './types';

export const marksKeys = {
  all: () => ['marks'] as const,
  teacherExaminations: (filters: TeacherExaminationFilters = {}) =>
    ['marks', 'teacher', 'examinations', filters] as const,
  roster: (sessionId: number | null) =>
    ['marks', 'session-roster', sessionId] as const,
  corrections: () => ['marks', 'correction-requests'] as const,
  resultsOverview: (examId: number | null, schoolId?: number | null) =>
    ['marks', 'exam-results', 'overview', examId, schoolId ?? null] as const,
  resultsListing: (examId: number | null, params: ExamResultsListingParams) =>
    ['marks', 'exam-results', 'listing', examId, params] as const,
  resultsStudentDetail: (
    examId: number | null,
    studentId: number | null,
    schoolId?: number | null,
  ) =>
    [
      'marks',
      'exam-results',
      'student',
      examId,
      studentId,
      schoolId ?? null,
    ] as const,
  resultsHistory: (studentId: number | null, schoolId?: number | null) =>
    ['marks', 'exam-results', 'history', studentId, schoolId ?? null] as const,
};

export function useTeacherExaminations(
  filters: TeacherExaminationFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.teacherExaminations(filters),
    queryFn: () => api.teacherExaminations(filters),
    enabled,
  });
}

export function useSessionRoster(
  sessionId: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.roster(sessionId),
    queryFn: () => api.sessionRoster(sessionId!),
    enabled: enabled && sessionId != null && Number.isFinite(sessionId),
  });
}

export function useMarkCorrectionRequests() {
  return useQuery({
    queryKey: marksKeys.corrections(),
    queryFn: () => api.listMarkCorrectionRequests(),
  });
}

export function useExamResultsOverview(
  examId: number | null,
  schoolId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.resultsOverview(examId, schoolId),
    queryFn: () => api.examResultsOverview(examId!, schoolId),
    enabled: enabled && examId != null && Number.isFinite(examId),
  });
}

export function useExamResultsListing(
  examId: number | null,
  params: ExamResultsListingParams,
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.resultsListing(examId, params),
    queryFn: () => api.examResultsListing(examId!, params),
    enabled: enabled && examId != null && Number.isFinite(examId),
  });
}

export function useExamResultsStudentDetail(
  examId: number | null,
  studentId: number | null,
  schoolId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.resultsStudentDetail(examId, studentId, schoolId),
    queryFn: () =>
      api.examResultsStudentDetail(examId!, studentId!, schoolId),
    enabled:
      enabled &&
      examId != null &&
      Number.isFinite(examId) &&
      studentId != null &&
      Number.isFinite(studentId),
  });
}

export function useExamResultsHistory(
  studentId: number | null,
  schoolId?: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: marksKeys.resultsHistory(studentId, schoolId),
    queryFn: () => api.examResultsHistory(studentId!, schoolId),
    enabled: enabled && studentId != null && Number.isFinite(studentId),
  });
}

// Mutations intentionally do not invalidate queries: the marks screens
// explicitly refetch the roster and examinations after writes, mirroring the
// web workflow so partial saves keep their draft reconciliation order.

export function useCreateSessionMark() {
  return useMutation({
    mutationFn: (payload: CreateSessionMarkPayload) =>
      api.createSessionMark(payload),
  });
}

export function useUpdateSessionMark() {
  return useMutation({
    mutationFn: ({
      markId,
      payload,
    }: {
      markId: number;
      payload: UpdateSessionMarkPayload;
    }) => api.updateSessionMark(markId, payload),
  });
}

export function useSubmitSessionMarks() {
  return useMutation({
    mutationFn: (sessionId: number) => api.submitSessionMarks(sessionId),
  });
}

export function useCreateMarkCorrectionRequest() {
  return useMutation({
    mutationFn: (payload: CreateMarkCorrectionRequestPayload) =>
      api.createMarkCorrectionRequest(payload),
  });
}
