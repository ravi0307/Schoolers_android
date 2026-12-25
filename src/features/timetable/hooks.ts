import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import * as api from './api';
import type {
  TimetableCreatePeriodPayload,
  TimetableEntryUpdatePayload,
} from './types';

export const timetableKeys = {
  all: () => ['timetable'] as const,
  myChildren: () => ['timetable', 'my-children'] as const,
  academicYears: () => ['timetable', 'academic-years'] as const,
  classes: () => ['timetable', 'classes'] as const,
  subjects: () => ['timetable', 'subjects'] as const,
  periods: () => ['timetable', 'periods'] as const,
  teachers: () => ['timetable', 'teachers'] as const,
  responsibilities: () => ['timetable', 'responsibilities'] as const,
  academicEvents: (yearId: string | number | null) =>
    ['timetable', 'academic-events', yearId] as const,
  classTimetable: (classId: number | null) =>
    ['timetable', 'class', classId] as const,
  classWeek: (classId: number | null, weekStart: string) =>
    ['timetable', 'class-week', classId, weekStart] as const,
  classDay: (classId: number | null, day: string) =>
    ['timetable', 'class-day', classId, day] as const,
  teacherWeek: (weekStart: string) =>
    ['timetable', 'teacher-week', weekStart] as const,
  teacherDay: (day: string) => ['timetable', 'teacher-day', day] as const,
};

// ---- Supporting reads -------------------------------------------------------

export function useMyChildren() {
  return useQuery({
    queryKey: timetableKeys.myChildren(),
    queryFn: api.getMyChildren,
  });
}

export function useAcademicYears() {
  return useQuery({
    queryKey: timetableKeys.academicYears(),
    queryFn: api.listAcademicYears,
  });
}

export function useClasses() {
  return useQuery({
    queryKey: timetableKeys.classes(),
    queryFn: api.listClasses,
  });
}

export function useSubjects() {
  return useQuery({
    queryKey: timetableKeys.subjects(),
    queryFn: api.listSubjects,
  });
}

export function usePeriods() {
  return useQuery({
    queryKey: timetableKeys.periods(),
    queryFn: api.listPeriods,
  });
}

export function useTeachers() {
  return useQuery({
    queryKey: timetableKeys.teachers(),
    queryFn: api.listTeachers,
  });
}

export function useMyTeacherResponsibilities() {
  return useQuery({
    queryKey: timetableKeys.responsibilities(),
    queryFn: api.getMyTeacherResponsibilities,
  });
}

export function useAcademicEvents(
  yearId: string | number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: timetableKeys.academicEvents(yearId),
    queryFn: () => api.listAcademicEvents(yearId!),
    enabled: enabled && yearId != null && yearId !== '',
  });
}

/** Load every class's recurring template (used by the admin overview). */
export function useClassTimetables(classIds: number[], enabled = true) {
  return useQueries({
    queries: classIds.map(classId => ({
      queryKey: timetableKeys.classTimetable(classId),
      queryFn: () => api.getClassTimetable(classId),
      enabled: enabled && classId != null,
    })),
  });
}

// ---- Read hooks -------------------------------------------------------------

export function useClassTimetableWeek(
  classId: number | null,
  weekStart: string,
  enabled = true,
) {
  return useQuery({
    queryKey: timetableKeys.classWeek(classId, weekStart),
    queryFn: () => api.getClassTimetableWeek(classId!, weekStart),
    enabled: enabled && classId != null,
  });
}

export function useClassTimetableDay(
  classId: number | null,
  day: string,
  enabled = true,
) {
  return useQuery({
    queryKey: timetableKeys.classDay(classId, day),
    queryFn: () => api.getClassTimetableDay(classId!, day),
    enabled: enabled && classId != null && Boolean(day),
  });
}

export function useTeacherWeek(weekStart: string, enabled = true) {
  return useQuery({
    queryKey: timetableKeys.teacherWeek(weekStart),
    queryFn: () => api.getTeacherWeek(weekStart),
    enabled,
  });
}

export function useTeacherDay(day: string, enabled = true) {
  return useQuery({
    queryKey: timetableKeys.teacherDay(day),
    queryFn: () => api.getTeacherDay(day),
    enabled: enabled && Boolean(day),
  });
}

// ---- Admin mutations --------------------------------------------------------

export function useCreateWeekPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      classId,
      payload,
    }: {
      classId: number;
      payload: TimetableCreatePeriodPayload;
    }) => api.createWeekPeriod(classId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    },
  });
}

export function useUpdateTimetableEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      entryId,
      payload,
    }: {
      entryId: number;
      payload: TimetableEntryUpdatePayload;
    }) => api.updateEntry(entryId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    },
  });
}

export function useDeleteTimetableEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entryId: number) => api.deleteEntry(entryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    },
  });
}

export function useClearClassSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (classId: number) => api.clearClassSchedule(classId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    },
  });
}

export function useCopyClassSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      classId,
      sourceClassId,
    }: {
      classId: number;
      sourceClassId: number;
    }) => api.copyClassSchedule(classId, sourceClassId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    },
  });
}
