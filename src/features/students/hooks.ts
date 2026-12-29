import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {academicsKeys} from '@/features/academics/hooks';
import * as api from './api';
import type {
  StudentCreatePayload,
  StudentListParams,
  StudentUpdatePayload,
} from './types';

export const studentsKeys = {
  all: () => ['students'] as const,
  directory: (params: StudentListParams) =>
    [
      'students',
      'directory',
      params.search ?? '',
      params.class_id ?? null,
      params.attendance_date ?? '',
      Boolean(params.include_inactive),
    ] as const,
  summary: (date: string) => ['students', 'summary', date] as const,
};

type StudentsQueryClient = ReturnType<typeof useQueryClient>;

/**
 * Invalidate every cache affected by a student write: this module's directory
 * and summary, the academics student pages, and class student counts.
 */
function invalidateStudentConsumers(queryClient: StudentsQueryClient): void {
  void queryClient.invalidateQueries({queryKey: studentsKeys.all()});
  void queryClient.invalidateQueries({queryKey: academicsKeys.students()});
  void queryClient.invalidateQueries({queryKey: academicsKeys.classes()});
}

export function useStudentsDirectory(params: StudentListParams) {
  return useQuery({
    queryKey: studentsKeys.directory(params),
    queryFn: () => api.listAllStudents({...params, include_inactive: true}),
  });
}

export function useStudentsSummary(date: string) {
  return useQuery({
    queryKey: studentsKeys.summary(date),
    queryFn: () => api.getStudentsSummary({date: date || undefined}),
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StudentCreatePayload) => api.createStudent(payload),
    onSuccess: () => {
      invalidateStudentConsumers(queryClient);
    },
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      studentId,
      payload,
    }: {
      studentId: number;
      payload: StudentUpdatePayload;
    }) => api.updateStudent(studentId, payload),
    onSuccess: () => {
      invalidateStudentConsumers(queryClient);
    },
  });
}
