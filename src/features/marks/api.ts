import {apiClient} from '@/core/api/client';
import type {
  CreateMarkCorrectionRequestPayload,
  CreateSessionMarkPayload,
  ExamResultsHistory,
  ExamResultsListing,
  ExamResultsListingParams,
  ExamResultsOverview,
  ExamResultsStudentDetail,
  MarkCorrectionRequest,
  MarkWriteResponse,
  SessionRoster,
  SubmitSessionMarksResponse,
  TeacherExaminationFilters,
  TeacherExaminationsRead,
  UpdateSessionMarkPayload,
} from './types';

const TEACHER_EXAMINATION_FILTERS = [
  'year_id',
  'period_id',
  'type_id',
  'class_id',
  'subject_id',
  'status',
] as const;

/**
 * Teacher-scoped examination/session list. The server derives scope from the
 * JWT; only the documented read filters are forwarded.
 */
export function teacherExaminations(
  filters: TeacherExaminationFilters = {},
): Promise<TeacherExaminationsRead> {
  const params: Record<string, string | number> = {};
  for (const key of TEACHER_EXAMINATION_FILTERS) {
    const value = filters?.[key];
    if (value !== null && value !== undefined && value !== '') {
      params[key] = value;
    }
  }
  return apiClient
    .get<TeacherExaminationsRead>('/marks/teacher/examinations', {params})
    .then(r => r.data);
}

export function sessionRoster(sessionId: number): Promise<SessionRoster> {
  return apiClient
    .get<SessionRoster>(`/marks/sessions/${sessionId}/roster`)
    .then(r => r.data);
}

export function createSessionMark(
  payload: CreateSessionMarkPayload,
): Promise<MarkWriteResponse> {
  return apiClient
    .post<MarkWriteResponse>('/marks/session-marks', payload)
    .then(r => r.data);
}

export function updateSessionMark(
  markId: number,
  payload: UpdateSessionMarkPayload,
): Promise<MarkWriteResponse> {
  return apiClient
    .patch<MarkWriteResponse>(`/marks/${markId}`, payload)
    .then(r => r.data);
}

export function submitSessionMarks(
  sessionId: number,
): Promise<SubmitSessionMarksResponse> {
  return apiClient
    .post<SubmitSessionMarksResponse>(`/marks/sessions/${sessionId}/submit`)
    .then(r => r.data);
}

export function listMarkCorrectionRequests(
  status?: string,
): Promise<MarkCorrectionRequest[]> {
  return apiClient
    .get<MarkCorrectionRequest[]>('/marks/correction-requests', {
      params: status ? {status} : undefined,
    })
    .then(r => r.data);
}

export function createMarkCorrectionRequest(
  payload: CreateMarkCorrectionRequestPayload,
): Promise<MarkCorrectionRequest> {
  return apiClient
    .post<MarkCorrectionRequest>('/marks/correction-requests', payload)
    .then(r => r.data);
}

export function examResultsOverview(
  examId: number,
  schoolId?: number | null,
): Promise<ExamResultsOverview> {
  return apiClient
    .get<ExamResultsOverview>(`/marks/exam-results/overview/${examId}`, {
      params: {school_id: schoolId ?? undefined},
    })
    .then(r => r.data);
}

export function examResultsListing(
  examId: number,
  params: ExamResultsListingParams,
): Promise<ExamResultsListing> {
  return apiClient
    .get<ExamResultsListing>(`/marks/exam-results/${examId}`, {params})
    .then(r => r.data);
}

export function examResultsStudentDetail(
  examId: number,
  studentId: number,
  schoolId?: number | null,
): Promise<ExamResultsStudentDetail> {
  return apiClient
    .get<ExamResultsStudentDetail>(
      `/marks/exam-results/${examId}/student/${studentId}`,
      {params: {school_id: schoolId ?? undefined}},
    )
    .then(r => r.data);
}

export function examResultsHistory(
  studentId: number,
  schoolId?: number | null,
): Promise<ExamResultsHistory> {
  return apiClient
    .get<ExamResultsHistory>(
      `/marks/exam-results/student/${studentId}/history`,
      {params: {school_id: schoolId ?? undefined}},
    )
    .then(r => r.data);
}
