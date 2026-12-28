import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {
  ClassCreatePayload,
  ClassUpdatePayload,
  HolidayCreatePayload,
  HolidayUpdatePayload,
  SubjectCreatePayload,
  SubjectUpdatePayload,
} from './types';

export const academicsKeys = {
  all: () => ['academics'] as const,
  classes: () => ['academics', 'classes'] as const,
  subjects: () => ['academics', 'subjects'] as const,
  holidays: () => ['academics', 'holidays'] as const,
  holidayConflicts: () => ['academics', 'holidays', 'conflicts'] as const,
  academicYears: () => ['academics', 'academic-years'] as const,
  classOfferings: (classId: number) =>
    ['academics', 'classes', classId, 'subjects'] as const,
  students: () => ['academics', 'students'] as const,
  teachers: () => ['academics', 'teachers'] as const,
};

export function useClasses() {
  return useQuery({
    queryKey: academicsKeys.classes(),
    queryFn: api.listClasses,
  });
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ClassCreatePayload) => api.createClass(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.classes()});
    },
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({id, payload}: {id: number; payload: ClassUpdatePayload}) =>
      api.updateClass(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.classes()});
    },
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteClass(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.classes()});
    },
  });
}

export function useSubjects() {
  return useQuery({
    queryKey: academicsKeys.subjects(),
    queryFn: api.listSubjects,
  });
}

export function useCreateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SubjectCreatePayload) => api.createSubject(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.subjects()});
    },
  });
}

export function useUpdateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({id, payload}: {id: number; payload: SubjectUpdatePayload}) =>
      api.updateSubject(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.subjects()});
    },
  });
}

export function useActivateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.activateSubject(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.subjects()});
    },
  });
}

export function useDeactivateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deactivateSubject(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.subjects()});
    },
  });
}

export function useHolidays() {
  return useQuery({
    queryKey: academicsKeys.holidays(),
    queryFn: () => api.listHolidays(),
  });
}

/** Non-blocking academic-years read for the holiday year selector. */
export function useAcademicYears() {
  return useQuery({
    queryKey: academicsKeys.academicYears(),
    queryFn: api.listAcademicYears,
    retry: 1,
  });
}

export function useHolidayConflicts() {
  return useMutation({
    mutationFn: (params: {
      start_date: string;
      end_date: string;
      exclude_holiday_id?: number;
    }) => api.holidayConflicts(params),
  });
}

export function useCreateHoliday() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: HolidayCreatePayload) => api.createHoliday(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.holidays()});
    },
  });
}

export function useUpdateHoliday() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({id, payload}: {id: number; payload: HolidayUpdatePayload}) =>
      api.updateHoliday(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.holidays()});
    },
  });
}

export function useDeleteHoliday() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteHoliday(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: academicsKeys.holidays()});
    },
  });
}

/** Non-blocking class-subject offerings for the class drawer Subjects tab. */
export function useClassOfferings(classId: number | null) {
  return useQuery({
    queryKey: academicsKeys.classOfferings(classId ?? -1),
    queryFn: () => api.listClassOfferings(classId!),
    enabled: Boolean(classId),
    retry: 1,
  });
}

export function usePaginatedStudents(classId: number | null) {
  return useQuery({
    queryKey: ['academics', 'students', classId],
    queryFn: () =>
      api.listStudents({class_id: classId ?? undefined, page: 1, page_size: 25}),
    enabled: Boolean(classId),
    retry: 1,
  });
}

export function useTeachers() {
  return useQuery({
    queryKey: academicsKeys.teachers(),
    queryFn: api.listTeachers,
  });
}
