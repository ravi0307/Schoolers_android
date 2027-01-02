import {formatCalendarDate} from '@/shared/format';
import type {
  AssessmentStatus,
  ExaminationStatus,
  GradeLevel,
  ParentExamination,
  ParentExaminationSession,
  ParentMarksFilters,
  ParentReportCardSubject,
  ParentSubjectMark,
  ResultStatus,
  WorkflowStatus,
} from './types';

/**
 * Format a calendar date for display (DD MMM YYYY). Date-only values retain
 * their calendar day in every time zone via the shared date formatter.
 */
export function formatMarksDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return formatCalendarDate(dateStr) || '—';
}

/**
 * Format date time for display (DD MMM YYYY, HH:mm).
 */
export function formatMarksDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '—';
  }
}

/**
 * Get tone for examination status badge.
 */
export function examStatusTone(status: ExaminationStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'published':
    case 'completed':
      return 'success';
    case 'scheduled':
    case 'in_progress':
      return 'info';
    case 'draft':
      return 'warning';
    case 'cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

/**
 * Get label for examination status.
 */
export function examStatusLabel(status: ExaminationStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'scheduled':
      return 'Scheduled';
    case 'in_progress':
      return 'In Progress';
    case 'published':
      return 'Published';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

/**
 * Get tone for workflow status badge.
 */
export function workflowStatusTone(status: WorkflowStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'published':
      return 'success';
    case 'submitted':
      return 'info';
    case 'draft':
      return 'warning';
    case 'cancelled':
      return 'danger';
    case 'scheduled':
    case 'in_progress':
      return 'info';
    default:
      return 'neutral';
  }
}

/**
 * Get label for workflow status.
 */
export function workflowStatusLabel(status: WorkflowStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'submitted':
      return 'Submitted';
    case 'published':
      return 'Published';
    case 'cancelled':
      return 'Cancelled';
    case 'scheduled':
      return 'Scheduled';
    case 'in_progress':
      return 'In Progress';
    default:
      return status;
  }
}

/**
 * Get tone for assessment status badge.
 */
export function assessmentStatusTone(status: AssessmentStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'present':
      return 'success';
    case 'absent':
      return 'danger';
    case 'exempt':
      return 'info';
    case 'withheld':
      return 'warning';
    case 'missing':
      return 'neutral';
    default:
      return 'neutral';
  }
}

/**
 * Get label for assessment status.
 */
export function assessmentStatusLabel(status: AssessmentStatus): string {
  switch (status) {
    case 'present':
      return 'Present';
    case 'absent':
      return 'Absent';
    case 'exempt':
      return 'Exempt';
    case 'withheld':
      return 'Withheld';
    case 'missing':
      return 'Missing';
    default:
      return status;
  }
}

/**
 * Get tone for result status badge.
 */
export function resultStatusTone(status: ResultStatus): 'success' | 'danger' | 'neutral' {
  switch (status) {
    case 'passed':
      return 'success';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

/**
 * Get label for result status.
 */
export function resultStatusLabel(status: ResultStatus): string {
  switch (status) {
    case 'passed':
      return 'Passed';
    case 'failed':
      return 'Failed';
    default:
      return '—';
  }
}

/**
 * Format score for display. Returns '—' for null/undefined.
 */
export function formatScore(
  score: number | null | undefined,
  maxMarks?: number | null,
): string {
  if (score === null || score === undefined) return '—';
  if (maxMarks != null && maxMarks > 0) {
    return `${score}/${maxMarks}`;
  }
  return String(score);
}

/**
 * Format a subject score with grade fallback for grade-only results.
 */
export function formatSubjectScore(
  score: number | null | undefined,
  maxMarks: number | null | undefined,
  grade: string | null | undefined,
): string {
  if (score != null) {
    const scoreLabel = formatScore(score, maxMarks);
    return grade ? `${scoreLabel} · Grade: ${grade}` : scoreLabel;
  }
  return grade ? `Grade: ${grade}` : '—';
}

/**
 * Format percentage for display. Returns '—' for null/undefined.
 */
export function formatPercentage(percentage: number | null | undefined): string {
  if (percentage === null || percentage === undefined) return '—';
  return `${percentage.toFixed(1)}%`;
}

/**
 * Format grade for display. Returns '—' for null/undefined.
 */
export function formatGrade(grade: string | null | undefined): string {
  if (!grade) return '—';
  return grade;
}

/**
 * Get grade label from grade levels.
 */
export function getGradeLabel(
  gradeLevels: GradeLevel[] | undefined,
  gradeValue: string | null | undefined,
): string {
  if (!gradeValue || !gradeLevels?.length) return formatGrade(gradeValue);
  const level = gradeLevels.find(l => l.label === gradeValue);
  return level?.label ?? formatGrade(gradeValue);
}

/**
 * Flatten examinations into session rows for list display.
 */
export function flattenParentExaminations(
  examinations: ParentExamination[],
): Array<ParentExaminationSession & {exam_id: number; exam_name: string; exam_type: string}> {
  const rows: Array<ParentExaminationSession & {exam_id: number; exam_name: string; exam_type: string}> = [];
  for (const exam of examinations) {
    for (const session of exam.sessions) {
      rows.push({
        ...session,
        exam_id: exam.exam_id,
        exam_name: exam.name,
        exam_type: exam.exam_type,
      });
    }
  }
  return rows;
}

/**
 * Build server query filters from UI filter state.
 */
export function buildParentMarksFilters(
  filters: {
    yearId?: number | null;
    periodId?: number | null;
    typeId?: number | null;
    classId?: number | null;
    subjectId?: number | null;
    status?: string;
    childId?: number | null;
  },
): ParentMarksFilters {
  const result: ParentMarksFilters = {};
  if (filters.yearId != null) result.year_id = filters.yearId;
  if (filters.periodId != null) result.period_id = filters.periodId;
  if (filters.typeId != null) result.type_id = filters.typeId;
  if (filters.classId != null) result.class_id = filters.classId;
  if (filters.subjectId != null) result.subject_id = filters.subjectId;
  if (filters.status != null && filters.status !== '') result.status = filters.status;
  if (filters.childId != null) result.child_id = filters.childId;
  return result;
}

/**
 * Find the academic period for a year from the catalog.
 */
export function findPeriodForYear(
  periods: {period_id: number; year_id: number; label: string}[] | undefined,
  yearId: number | null,
): {period_id: number; label: string} | null {
  if (!yearId || !periods?.length) return null;
  const match = periods.find(p => p.year_id === yearId);
  return match ? {period_id: match.period_id, label: match.label} : null;
}

/**
 * Filter subject marks by search query.
 */
export function filterSubjectMarks(
  subjects: ParentSubjectMark[],
  query: string,
): ParentSubjectMark[] {
  const q = query.trim().toLowerCase();
  if (!q) return subjects;
  return subjects.filter(
    s =>
      s.subject_name.toLowerCase().includes(q) ||
      (s.remarks?.toLowerCase().includes(q) ?? false),
  );
}

/**
 * Filter report card subjects by search query.
 */
export function filterReportCardSubjects(
  subjects: ParentReportCardSubject[],
  query: string,
): ParentReportCardSubject[] {
  const q = query.trim().toLowerCase();
  if (!q) return subjects;
  return subjects.filter(
    s =>
      s.subject_name.toLowerCase().includes(q) ||
      (s.remarks?.toLowerCase().includes(q) ?? false),
  );
}

/**
 * Compute subject statistics from marks detail.
 */
export interface SubjectStats {
  total: number;
  passed: number;
  failed: number;
  averagePercentage: number | null;
  highestPercentage: number | null;
  lowestPercentage: number | null;
}

export function computeSubjectStats(
  subjects: ParentSubjectMark[],
): SubjectStats {
  const withPercentage = subjects.filter(
    s => s.percentage != null && s.percentage !== null,
  );
  const passed = subjects.filter(s => s.result_status === 'passed').length;
  const failed = subjects.filter(s => s.result_status === 'failed').length;
  const percentages = withPercentage.map(s => s.percentage!).filter((v): v is number => v != null);

  return {
    total: subjects.length,
    passed,
    failed,
    averagePercentage:
      percentages.length > 0
        ? percentages.reduce((a, b) => a + b, 0) / percentages.length
        : null,
    highestPercentage:
      percentages.length > 0 ? Math.max(...percentages) : null,
    lowestPercentage:
      percentages.length > 0 ? Math.min(...percentages) : null,
  };
}

/**
 * Get examination status display info.
 */
export interface ExamStatusInfo {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  icon: string;
}

export function getExamStatusInfo(
  status: ExaminationStatus,
): ExamStatusInfo {
  return {
    label: examStatusLabel(status),
    tone: examStatusTone(status),
    icon: status === 'published' || status === 'completed'
      ? 'check-circle'
      : status === 'scheduled' || status === 'in_progress'
      ? 'clock'
      : status === 'draft'
      ? 'file-text'
      : 'x-circle',
  };
}

/**
 * Check if a session has results published for the child. Withheld and
 * unpublished child marks must never expose scores in the parent UI.
 */
export function isResultsPublished(session: ParentExaminationSession): boolean {
  return (
    session.workflow_status_child === 'published' &&
    !session.is_withheld &&
    session.mark_id != null
  );
}

/**
 * Check if marks are available for display for a session. Uses the same
 * published-and-not-withheld gate as the detail action.
 */
export function hasMarks(session: ParentExaminationSession): boolean {
  return isResultsPublished(session);
}

/**
 * Deferred feature notice for report card download.
 */
export const PARENT_REPORT_CARD_DOWNLOAD_NOTICE =
  'Report card downloads are not available in the Android app yet. Use the web portal to download report cards.';

/**
 * Deferred feature notice for exam schedule export.
 */
export const PARENT_EXAM_SCHEDULE_EXPORT_NOTICE =
  'Exam schedule export is not available in the Android app yet. Use the web portal to export the schedule.';