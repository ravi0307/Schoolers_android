import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {attendanceKeys} from '@/features/attendance/hooks';
import {studentsKeys} from '@/features/students/keys';
import {timetableKeys} from '@/features/timetable/hooks';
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
  academicPeriods: (yearId: number) =>
    ['academics', 'academic-periods', yearId] as const,
  examinationTypes: () => ['academics', 'examination-types'] as const,
  gradeLevels: (scaleId: number) =>
    ['academics', 'grade-levels', scaleId] as const,
  classOfferingsAll: () => ['academics', 'class-offerings'] as const,
  classOfferings: (classId: number) =>
    ['academics', 'class-offerings', classId] as const,
  students: () => ['academics', 'students'] as const,
  studentPage: (classId: number | null, page: number) =>
    ['academics', 'students', classId, page] as const,
  teachers: () => ['academics', 'teachers'] as const,
};

type AcademicsQueryClient = ReturnType<typeof useQueryClient>;

/** Invalidate every cache that reads the classes list (timetable, attendance,
 *  student directory and academic student pages, and the class offerings
 *  attached to a class). */
function invalidateClassConsumers(queryClient: AcademicsQueryClient): void {
  void queryClient.invalidateQueries({queryKey: academicsKeys.classes()});
  void queryClient.invalidateQueries({queryKey: timetableKeys.classes()});
  void queryClient.invalidateQueries({queryKey: attendanceKeys.classes()});
  void queryClient.invalidateQueries({queryKey: academicsKeys.students()});
  void queryClient.invalidateQueries({queryKey: studentsKeys.directory()});
}

/** Invalidate every cache that reads the subject catalog, including the
 *  class-subject offerings that embed subject names. */
function invalidateSubjectConsumers(queryClient: AcademicsQueryClient): void {
  void queryClient.invalidateQueries({queryKey: academicsKeys.subjects()});
  void queryClient.invalidateQueries({queryKey: timetableKeys.subjects()});
  void queryClient.invalidateQueries({queryKey: academicsKeys.classOfferingsAll()});
}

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
      invalidateClassConsumers(queryClient);
    },
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({id, payload}: {id: number; payload: ClassUpdatePayload}) =>
      api.updateClass(id, payload),
    onSuccess: () => {
      invalidateClassConsumers(queryClient);
    },
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteClass(id),
    onSuccess: () => {
      invalidateClassConsumers(queryClient);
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
      invalidateSubjectConsumers(queryClient);
    },
  });
}

export function useUpdateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({id, payload}: {id: number; payload: SubjectUpdatePayload}) =>
      api.updateSubject(id, payload),
    onSuccess: () => {
      invalidateSubjectConsumers(queryClient);
    },
  });
}

export function useActivateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.activateSubject(id),
    onSuccess: () => {
      invalidateSubjectConsumers(queryClient);
    },
  });
}

export function useDeactivateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deactivateSubject(id),
    onSuccess: () => {
      invalidateSubjectConsumers(queryClient);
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

/** Year-scoped academic periods for the marks filters. */
export function useAcademicPeriods(
  yearId: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: academicsKeys.academicPeriods(yearId ?? -1),
    queryFn: () => api.listAcademicPeriods(yearId!),
    enabled: enabled && yearId != null && Number.isFinite(yearId),
    retry: 1,
  });
}

/** School-scoped examination types for the marks filters. */
export function useExaminationTypes() {
  return useQuery({
    queryKey: academicsKeys.examinationTypes(),
    queryFn: api.listExaminationTypes,
    retry: 1,
  });
}

/** Grade-scale levels for grade-format marks entry and correction. */
export function useGradeLevels(scaleId: number | null, enabled = true) {
  return useQuery({
    queryKey: academicsKeys.gradeLevels(scaleId ?? -1),
    queryFn: () => api.listGradeLevels(scaleId!),
    enabled: enabled && scaleId != null && Number.isFinite(scaleId),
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

export function usePaginatedStudents(classId: number | null, page: number = 1) {
  const safePage = Math.max(1, page);
  return useQuery({
    queryKey: academicsKeys.studentPage(classId, safePage),
    queryFn: () =>
      api.listStudents({
        class_id: classId ?? undefined,
        page: safePage,
        page_size: 25,
      }),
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
