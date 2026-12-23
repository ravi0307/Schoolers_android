import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {
  ParentAttendanceFilters,
  ParentAttendanceRecord,
  AttendanceSummary,
  AttendanceSessionCreate,
  AttendanceCorrectionCreate,
  AttendanceCorrectionDecision,
  StaffAttendanceMarkBulk,
} from './types';

// Query keys
export const parentAttendanceKeys = {
  all: ['parent-attendance'] as const,
  list: (filters: ParentAttendanceFilters) => 
    [...parentAttendanceKeys.all, 'list', filters] as const,
  detail: (id: number) => 
    [...parentAttendanceKeys.all, 'detail', id] as const,
  summary: (studentId: number, yearId?: number) => 
    [...parentAttendanceKeys.all, 'summary', studentId, yearId] as const,
  monthly: (studentId: number, yearId?: number) => 
    [...parentAttendanceKeys.all, 'monthly', studentId, yearId] as const,
};

export const teacherAttendanceKeys = {
  all: ['teacher-attendance'] as const,
  classes: () => [...teacherAttendanceKeys.all, 'classes'] as const,
  classOptions: () => [...teacherAttendanceKeys.all, 'class-options'] as const,
  range: (classId: number, dateFrom: string, dateTo: string) => 
    [...teacherAttendanceKeys.all, 'range', classId, dateFrom, dateTo] as const,
  summary: (classId: number, date: string) => 
    [...teacherAttendanceKeys.all, 'summary', classId, date] as const,
  sheet: (classId: number, date: string) => 
    [...teacherAttendanceKeys.all, 'sheet', classId, date] as const,
  history: (studentId: number, classId: number | undefined, dateFrom: string | undefined, dateTo: string | undefined) => 
    [...teacherAttendanceKeys.all, 'history', studentId, classId, dateFrom, dateTo] as const,
  corrections: (status?: string) => 
    [...teacherAttendanceKeys.all, 'corrections', status] as const,
};

export const adminAttendanceKeys = {
  all: ['admin-attendance'] as const,
  staff: (params: {date_from?: string; date_to?: string; staff_id?: number; latest_only?: boolean}) => 
    [...adminAttendanceKeys.all, 'staff', params] as const,
};

// Parent attendance hooks
export function useParentAttendance(filters: ParentAttendanceFilters) {
  return useQuery({
    queryKey: parentAttendanceKeys.list(filters),
    queryFn: () => api.getParentAttendance(filters),
    placeholderData: (previous) => previous,
  });
}

export function useParentAttendanceDetail(attendanceId: number | null) {
  return useQuery({
    queryKey: parentAttendanceKeys.detail(attendanceId!),
    queryFn: () => api.getParentAttendanceById(attendanceId!),
    enabled: !!attendanceId,
  });
}

/**
 * Compute summary from attendance rows
 */
export function useParentAttendanceSummary(
  _rows: ParentAttendanceRecord[],
  _leaveMap: Map<string, unknown>,
  _holidayMap: Map<string, unknown>,
  _yearStart: string | null,
  _yearEnd: string | null,
  _todayKey: string,
): AttendanceSummary {
  // This is computed in the component, not a hook - keeping for reference
  return {
    present: 0,
    absent: 0,
    half_days: 0,
    leave_days: 0,
    accounted_days: 0,
    working_days: 0,
    remaining_days: 0,
    percentage: null,
  };
}

/**
 * Teacher attendance hooks
 */
export function useClassAttendanceRange(
  classId: number | null,
  dateFrom: string,
  dateTo: string,
) {
  return useQuery({
    queryKey: teacherAttendanceKeys.range(classId!, dateFrom, dateTo),
    queryFn: () => api.getClassAttendanceRange(classId!, dateFrom, dateTo),
    enabled: !!classId,
  });
}

export function useClassAttendanceSheet(
  classId: number | null,
  date: string,
) {
  return useQuery({
    queryKey: teacherAttendanceKeys.sheet(classId!, date),
    queryFn: () => api.getClassAttendanceSheet(classId!, date),
    enabled: !!classId,
  });
}

export function useClassAttendanceSummary(
  classId: number | null,
  date: string,
) {
  return useQuery({
    queryKey: teacherAttendanceKeys.summary(classId!, date),
    queryFn: () => api.getClassAttendanceSummary(classId!, date),
    enabled: !!classId,
  });
}

export function useAttendanceHistory(
  studentId: number | null,
  classId: number | undefined,
  dateFrom: string | undefined,
  dateTo: string | undefined,
) {
  return useQuery({
    queryKey: teacherAttendanceKeys.history(studentId!, classId, dateFrom, dateTo),
    queryFn: () => api.getAttendanceHistory({
      student_id: studentId!,
      class_id: classId,
      date_from: dateFrom,
      date_to: dateTo,
    }),
    enabled: !!studentId,
  });
}

export function useAttendanceCorrections(status?: string) {
  return useQuery({
    queryKey: teacherAttendanceKeys.corrections(status),
    queryFn: () => api.getAttendanceCorrections(status),
  });
}

// Mutations
export function useSaveAttendanceSession() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (payload: AttendanceSessionCreate) => api.saveAttendanceSession(payload),
    onSuccess: (data, variables) => {
      // Invalidate sheet and range queries
      queryClient.invalidateQueries({
        queryKey: teacherAttendanceKeys.sheet(variables.class_id, variables.date),
      });
      queryClient.invalidateQueries({
        queryKey: teacherAttendanceKeys.range(variables.class_id, '', ''),
      });
    },
  });
}

export function useSubmitAttendanceSession() {
  return useMutation({
    mutationFn: (sessionId: number) => api.submitAttendanceSession(sessionId),
  });
}

export function useRequestAttendanceCorrection() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (payload: AttendanceCorrectionCreate) => api.requestAttendanceCorrection(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: teacherAttendanceKeys.corrections()});
      queryClient.invalidateQueries({queryKey: teacherAttendanceKeys.history(0, undefined, undefined, undefined)});
    },
  });
}

export function useDecideAttendanceCorrection() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({requestId, payload}: {requestId: number; payload: AttendanceCorrectionDecision}) => 
      api.decideAttendanceCorrection(requestId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: teacherAttendanceKeys.corrections()});
    },
  });
}

// Admin staff attendance hooks
export function useStaffAttendance(params: {
  date_from?: string;
  date_to?: string;
  staff_id?: number;
  latest_only?: boolean;
}) {
  return useQuery({
    queryKey: adminAttendanceKeys.staff(params),
    queryFn: () => api.getStaffAttendance(params),
  });
}

export function useMarkStaffAttendance() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (payload: StaffAttendanceMarkBulk) => api.markStaffAttendance(payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: adminAttendanceKeys.staff({date_from: variables.date, date_to: variables.date}),
      });
    },
  });
}