import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {
  LeaveDecisionAction,
  LeaveRequestCreate,
} from './types';

export const leaveKeys = {
  all: () => ['leave'] as const,
  mine: () => ['leave', 'mine'] as const,
  adminList: () => ['leave', 'admin'] as const,
  children: () => ['leave', 'children'] as const,
  academicYears: () => ['leave', 'academic-years'] as const,
  holidays: () => ['leave', 'holidays'] as const,
};

export function useMyLeaves() {
  return useQuery({
    queryKey: leaveKeys.mine(),
    queryFn: api.listMyLeaves,
  });
}

export function useAdminLeaves() {
  return useQuery({
    queryKey: leaveKeys.adminList(),
    queryFn: () => api.listAllLeaves(),
  });
}

export function useMyChildren() {
  return useQuery({
    queryKey: leaveKeys.children(),
    queryFn: api.getMyChildren,
  });
}

export function useAcademicYears() {
  return useQuery({
    queryKey: leaveKeys.academicYears(),
    queryFn: api.listAcademicYears,
  });
}

export function useHolidays() {
  return useQuery({
    queryKey: leaveKeys.holidays(),
    queryFn: api.listHolidays,
  });
}

export function useCreateLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LeaveRequestCreate) => api.createLeaveRequest(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: leaveKeys.mine()});
    },
  });
}

export interface ReviewLeaveInput {
  leaveId: number;
  action: LeaveDecisionAction;
  remark: string;
}

export function useReviewLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({leaveId, action, remark}: ReviewLeaveInput) =>
      action === 'Approved'
        ? api.approveLeaveRequest(leaveId, {remark})
        : api.rejectLeaveRequest(leaveId, {remark}),
    onSuccess: () => {
      // Refresh the admin queue and any cached parent/teacher history.
      void queryClient.invalidateQueries({queryKey: leaveKeys.all()});
    },
  });
}
