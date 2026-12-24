import {useMutation, useQueries, useQuery, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {
  AttendanceCorrectionCreate,
  AttendanceCorrectionDecision,
  AttendanceSessionCreate,
  ParentAttendanceFilters,
  StaffAttendanceMarkBulk,
} from './types';

export const attendanceKeys = {
  parent: (filters: ParentAttendanceFilters) => ['attendance', 'parent', filters] as const,
  academicYears: () => ['attendance', 'academic-years'] as const,
  holidays: () => ['attendance', 'holidays'] as const,
  myLeaves: () => ['attendance', 'my-leaves'] as const,
  myChildren: () => ['attendance', 'my-children'] as const,
  classes: () => ['attendance', 'classes'] as const,
  responsibilities: () => ['attendance', 'responsibilities'] as const,
  range: (classId: number, dateFrom: string, dateTo: string) =>
    ['attendance', 'range', classId, dateFrom, dateTo] as const,
  sheet: (classId: number, date: string) => ['attendance', 'sheet', classId, date] as const,
  students: (classId: number) => ['attendance', 'students', classId] as const,
  corrections: () => ['attendance', 'corrections'] as const,
  history: (studentId: number, classId?: number, dateFrom?: string, dateTo?: string) =>
    ['attendance', 'history', studentId, classId, dateFrom, dateTo] as const,
  staff: (params: {date_from?: string; date_to?: string; staff_id?: number}) =>
    ['attendance', 'staff', params] as const,
  staffList: () => ['attendance', 'staff-list'] as const,
};

// ---- Supporting reads -------------------------------------------------------

export function useAcademicYears() {
  return useQuery({
    queryKey: attendanceKeys.academicYears(),
    queryFn: api.listAcademicYears,
  });
}

export function useHolidays() {
  return useQuery({
    queryKey: attendanceKeys.holidays(),
    queryFn: api.listHolidays,
  });
}

export function useMyLeaves() {
  return useQuery({
    queryKey: attendanceKeys.myLeaves(),
    queryFn: api.listMyLeaves,
  });
}

export function useMyChildren() {
  return useQuery({
    queryKey: attendanceKeys.myChildren(),
    queryFn: api.getMyChildren,
  });
}

export function useClasses() {
  return useQuery({
    queryKey: attendanceKeys.classes(),
    queryFn: api.listClasses,
  });
}

export function useMyTeacherResponsibilities() {
  return useQuery({
    queryKey: attendanceKeys.responsibilities(),
    queryFn: api.getMyTeacherResponsibilities,
  });
}

export function useStaffList() {
  return useQuery({
    queryKey: attendanceKeys.staffList(),
    queryFn: api.listStaff,
  });
}

// ---- Parent attendance ------------------------------------------------------

export function useParentAttendance(filters: ParentAttendanceFilters, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.parent(filters),
    queryFn: () => api.getParentAttendance(filters),
    enabled: enabled && Number.isFinite(filters.student_id),
  });
}

// ---- Teacher attendance workflow -------------------------------------------

export function useClassAttendanceRange(
  classId: number | null,
  dateFrom: string,
  dateTo: string,
  enabled = true,
) {
  return useQuery({
    queryKey: attendanceKeys.range(classId!, dateFrom, dateTo),
    queryFn: () => api.getClassAttendanceRange(classId!, dateFrom, dateTo),
    enabled: enabled && classId != null,
  });
}

export function useClassAttendanceSheet(
  classId: number | null,
  date: string,
  enabled = true,
) {
  return useQuery({
    queryKey: attendanceKeys.sheet(classId!, date),
    queryFn: () => api.getClassAttendanceSheet(classId!, date),
    enabled: enabled && classId != null,
  });
}

/**
 * Six-month trend read: one range query per month. Shares keys with
 * `useClassAttendanceRange` so the selected month is fetched only once.
 */
export function useClassAttendanceTrend(
  classId: number | null,
  months: {key: string; label: string; dateFrom: string; dateTo: string}[],
) {
  return useQueries({
    queries: months.map(month => ({
      queryKey: attendanceKeys.range(classId!, month.dateFrom, month.dateTo),
      queryFn: () =>
        api.getClassAttendanceRange(classId!, month.dateFrom, month.dateTo),
      enabled: classId != null && month.dateTo >= month.dateFrom,
    })),
  });
}

export function useClassStudents(classId: number | null, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.students(classId!),
    queryFn: () => api.listClassStudents(classId!),
    enabled: enabled && classId != null,
  });
}

export function useAttendanceCorrections(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.corrections(),
    queryFn: () => api.getAttendanceCorrections(),
    enabled,
  });
}

export function useAttendanceHistory(
  studentId: number | null,
  classId?: number,
  dateFrom?: string,
  dateTo?: string,
) {
  return useQuery({
    queryKey: attendanceKeys.history(studentId!, classId, dateFrom, dateTo),
    queryFn: () =>
      api.getAttendanceHistory({
        student_id: studentId!,
        class_id: classId,
        date_from: dateFrom,
        date_to: dateTo,
      }),
    enabled: studentId != null,
  });
}

// ---- Teacher mutations -----------------------------------------------------

export function useSaveAttendanceSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AttendanceSessionCreate) => api.saveAttendanceSession(payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: attendanceKeys.sheet(variables.class_id, variables.date),
      });
      void queryClient.invalidateQueries({queryKey: ['attendance', 'range']});
      void queryClient.invalidateQueries({queryKey: attendanceKeys.corrections()});
    },
  });
}

export function useSubmitAttendanceSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: number) => api.submitAttendanceSession(sessionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['attendance', 'sheet']});
      void queryClient.invalidateQueries({queryKey: ['attendance', 'range']});
    },
  });
}

export function useRequestAttendanceCorrection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AttendanceCorrectionCreate) =>
      api.requestAttendanceCorrection(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: attendanceKeys.corrections()});
      void queryClient.invalidateQueries({queryKey: ['attendance', 'history']});
    },
  });
}

export function useDecideAttendanceCorrection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({requestId, payload}: {requestId: number; payload: AttendanceCorrectionDecision}) =>
      api.decideAttendanceCorrection(requestId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: attendanceKeys.corrections()});
      void queryClient.invalidateQueries({queryKey: ['attendance', 'range']});
    },
  });
}

// ---- Admin staff attendance ------------------------------------------------

export function useStaffAttendance(params: {
  date_from?: string;
  date_to?: string;
  staff_id?: number;
}) {
  return useQuery({
    queryKey: attendanceKeys.staff(params),
    queryFn: () => api.getStaffAttendance(params),
  });
}

export function useMarkStaffAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StaffAttendanceMarkBulk) => api.markStaffAttendance(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['attendance', 'staff']});
    },
  });
}
