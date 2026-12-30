import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import * as attendanceApi from '@/features/attendance/api';
import {attendanceKeys} from '@/features/attendance/hooks';
import type {
  StaffAttendanceMarkBulk,
  StaffAttendanceRecord,
} from '@/features/attendance/types';
import * as api from './api';
import type {
  StaffCreatePayload,
  StaffUpdatePayload,
} from './types';

export const staffKeys = {
  all: () => ['staff'] as const,
  directory: () => ['staff', 'directory'] as const,
};

type StaffQueryClient = ReturnType<typeof useQueryClient>;

/** Refresh the staff directory and the legacy attendance staff-list cache. */
function invalidateStaffConsumers(queryClient: StaffQueryClient): void {
  void queryClient.invalidateQueries({queryKey: staffKeys.all()});
  void queryClient.invalidateQueries({
    queryKey: attendanceKeys.staffList(),
  });
}

export function useStaffDirectory() {
  return useQuery({
    queryKey: staffKeys.directory(),
    queryFn: api.listStaff,
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StaffCreatePayload) => api.createStaff(payload),
    onSuccess: () => {
      invalidateStaffConsumers(queryClient);
    },
  });
}

export function useUpdateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      staffId,
      payload,
    }: {
      staffId: number;
      payload: StaffUpdatePayload;
    }) => api.updateStaff(staffId, payload),
    onSuccess: () => {
      invalidateStaffConsumers(queryClient);
    },
  });
}

export function useDeleteStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (staffId: number) => api.deleteStaff(staffId),
    onSuccess: () => {
      invalidateStaffConsumers(queryClient);
    },
  });
}

/**
 * Staff attendance for one calendar day. Shares the
 * `['attendance', 'staff', params]` cache key with the admin attendance
 * screen so both views stay in sync.
 */
export function useStaffDayAttendance(date: string) {
  return useQuery({
    queryKey: attendanceKeys.staff({date_from: date, date_to: date}),
    queryFn: () =>
      attendanceApi.getStaffAttendance({date_from: date, date_to: date}),
    enabled: Boolean(date),
  });
}

/** Wider staff attendance window for the details drawer (last 30 days). */
export function useStaffAttendanceHistory(
  dateFrom: string,
  dateTo: string,
  enabled = true,
) {
  return useQuery({
    queryKey: attendanceKeys.staff({date_from: dateFrom, date_to: dateTo}),
    queryFn: () =>
      attendanceApi.getStaffAttendance({date_from: dateFrom, date_to: dateTo}),
    enabled: enabled && Boolean(dateFrom) && Boolean(dateTo),
  });
}

export function useMarkStaffAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: StaffAttendanceMarkBulk) =>
      attendanceApi.markStaffAttendance(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['attendance', 'staff']});
    },
  });
}

export type {StaffAttendanceRecord};
