/**
 * Admin Students module: directory, filters, summaries, details drawer and
 * create/edit forms mirroring the web AdminStudents page and its drawers.
 */

export {AdminStudentsScreen} from './screens/AdminStudentsScreen';

export type {
  StudentRead,
  StudentsPage,
  StudentsSummary,
  StudentListParams,
  StudentCreatePayload,
  StudentUpdatePayload,
  StudentDraft,
  StudentDraftErrors,
  StudentStatusFilter,
  StudentSortField,
  StudentSortDirection,
} from './types';

export {
  useStudentsDirectory,
  useStudentsSummary,
  useCreateStudent,
  useUpdateStudent,
  studentsKeys,
} from './hooks';

export {
  STUDENT_STATUS_OPTIONS,
  STUDENT_GENDER_OPTIONS,
  STUDENT_FORM_GENDER_OPTIONS,
  STUDENT_SORT_OPTIONS,
  STUDENT_SORT_DIRECTION_OPTIONS,
  STUDENT_PAGE_SIZE_OPTIONS,
  DEFAULT_STUDENT_PAGE_SIZE,
  EMPTY_STUDENT_DRAFT,
  studentToDraft,
  validateStudentDraft,
  isNewStudentDraftDirty,
  buildStudentCreatePayload,
  buildStudentUpdatePayload,
  filterStudents,
  sortStudents,
  attendanceLabel,
  attendanceTone,
  attendanceDetailTone,
  statusLabel,
  statusTone,
  formatStudentDate,
  studentDocumentFilename,
} from './utils';
