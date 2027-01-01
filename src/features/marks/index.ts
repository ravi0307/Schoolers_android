/**
 * Teacher Marks & Examinations module: dashboard, correction requests,
 * published results analytics and session mark entry mirroring the web
 * `TeacherMarksDashboard.jsx` and `TeacherMarksEntry.jsx` pages.
 */

export {TeacherMarksDashboardScreen} from './screens/TeacherMarksDashboardScreen';
export type {
  TeacherMarksDashboardNavigation,
  TeacherMarksDashboardScreenProps,
  TeacherMarksTab,
  TeacherMarksTarget,
} from './screens/TeacherMarksDashboardScreen';
export {TeacherMarksEntryScreen} from './screens/TeacherMarksEntryScreen';
export type {
  TeacherMarksEntryNavigation,
  TeacherMarksEntryRoute,
  TeacherMarksEntryScreenProps,
} from './screens/TeacherMarksEntryScreen';

export {MarksBadge} from './components/MarksBadge';
export type {MarksBadgeProps} from './components/MarksBadge';
export {MarksStatCard, marksStatForeground} from './components/MarksStatCard';
export type {MarksStatCardProps, MarksStatTone} from './components/MarksStatCard';
export {MarksRetryNotice} from './components/MarksRetryNotice';
export type {MarksRetryNoticeProps} from './components/MarksRetryNotice';
export {MarksPager} from './components/MarksPager';
export type {MarksPagerProps} from './components/MarksPager';
export {ExamDetailsSheet} from './components/ExamDetailsSheet';
export type {ExamDetailsSheetProps} from './components/ExamDetailsSheet';
export {CorrectionRequestSheet} from './components/CorrectionRequestSheet';
export type {CorrectionRequestSheetProps} from './components/CorrectionRequestSheet';
export {CorrectionFormSheet} from './components/CorrectionFormSheet';
export type {CorrectionFormSheetProps} from './components/CorrectionFormSheet';
export {StudentResultSheet} from './components/StudentResultSheet';
export type {StudentResultSheetProps} from './components/StudentResultSheet';
export {ReviewMarksSheet} from './components/ReviewMarksSheet';
export type {ReviewMarksSheetProps} from './components/ReviewMarksSheet';

export type {
  CorrectionCounts,
  CreateMarkCorrectionRequestPayload,
  CreateSessionMarkPayload,
  DistributionRow,
  EntryDraft,
  EntryValidation,
  ExamDetails,
  ExamOverallResult,
  ExaminationSessionRow,
  ExamResultsHistory,
  ExamResultsHistoryItem,
  ExamResultsListing,
  ExamResultsListingParams,
  ExamResultsOverview,
  ExamResultsStudentDetail,
  ExamResultsStudentRow,
  MarkCorrectionAuditEntry,
  MarkCorrectionRequest,
  MarksBadgeTone,
  MarksDropdownOption,
  MarksExamFilterValues,
  MarksSessionAction,
  MarkWriteResponse,
  RosterCounters,
  RosterStudent,
  RosterSummary,
  SessionRoster,
  SubjectWiseResult,
  SubmitSessionMarksResponse,
  TeacherExamination,
  TeacherExaminationFilters,
  TeacherExaminationSession,
  TeacherExaminationSummary,
  TeacherExaminationsRead,
  TeacherMarksEntryParams,
  UpdateSessionMarkPayload,
} from './types';

export {
  createMarkCorrectionRequest,
  createSessionMark,
  examResultsHistory,
  examResultsListing,
  examResultsOverview,
  examResultsStudentDetail,
  listMarkCorrectionRequests,
  sessionRoster,
  submitSessionMarks,
  teacherExaminations,
  updateSessionMark,
} from './api';

export {
  marksKeys,
  useCreateMarkCorrectionRequest,
  useCreateSessionMark,
  useExamResultsHistory,
  useExamResultsListing,
  useExamResultsOverview,
  useExamResultsStudentDetail,
  useMarkCorrectionRequests,
  useSessionRoster,
  useSubmitSessionMarks,
  useTeacherExaminations,
  useUpdateSessionMark,
} from './hooks';

export {useMarksLocalPagination, useMarksPagination, useMarksServerPagination} from './pagination';
export type {MarksPagerState} from './pagination';

export * from './utils';
