import type {StudentListParams} from './types';

export const studentsKeys = {
  all: () => ['students'] as const,
  /**
   * Directory query key. Call with params for a specific directory read, or
   * with no arguments for a prefix that matches every cached directory page.
   */
  directory: (params?: StudentListParams) =>
    params
      ? ([
          'students',
          'directory',
          params.search ?? '',
          params.class_id ?? null,
          params.attendance_date ?? '',
          Boolean(params.include_inactive),
        ] as const)
      : (['students', 'directory'] as const),
  summary: (date: string) => ['students', 'summary', date] as const,
};
