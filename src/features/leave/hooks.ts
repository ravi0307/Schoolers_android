import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import * as api from './api';
import type {LeaveRequestCreate} from './types';

export const leaveKeys = {
  mine: () => ['leave', 'mine'] as const,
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
