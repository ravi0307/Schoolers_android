/**
 * Admin Staff module: directory, filters, summaries, daily attendance,
 * details drawer and create/edit forms mirroring the web AdminStaff page.
 */

export {AdminStaffScreen} from './screens/AdminStaffScreen';

export type {
  StaffRead,
  NormalizedStaff,
  StaffRoleCategory,
  StaffPayload,
  StaffCreatePayload,
  StaffUpdatePayload,
  StaffDraft,
  StaffDraftErrors,
  StaffDraftField,
  StaffFilters,
  StaffAttendanceRecord,
} from './types';

export {
  staffKeys,
  useStaffDirectory,
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
  useStaffDayAttendance,
  useStaffAttendanceHistory,
  useMarkStaffAttendance,
} from './hooks';

export {
  STAFF_ATTENDANCE_STATUS_OPTIONS,
  STAFF_MARITAL_STATUS_OPTIONS,
  STAFF_GENDER_OPTIONS,
  STAFF_PAGE_SIZE_OPTIONS,
  DEFAULT_STAFF_PAGE_SIZE,
  EMPTY_STAFF_DRAFT,
  normalizeStaffPerson,
  staffIdOf,
  staffIdLabel,
  staffRoleLabel,
  staffRoleTone,
  staffAttendanceTone,
  staffEmploymentStatus,
  canManageStaffRow,
  staffRoleFormOptions,
  staffToDraft,
  validateStaffDraft,
  isNewStaffDraftDirty,
  buildStaffPayload,
  isStaffDraftDirty,
  staffFilterRoleOptions,
  filterStaff,
  summarizeStaffAttendance,
  summarizeStaffHistory,
  sortStaffHistoryDesc,
  formatStaffDateShort,
  formatStaffDateReadable,
  isoDaysAgo,
  staffTodayIso,
} from './utils';
