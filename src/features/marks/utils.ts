/**
 * Pure helpers for the teacher Marks & Examinations module, ported from the
 * web `utils/teacherPortal.js`, `TeacherMarksDashboard.jsx` and
 * `TeacherMarksEntry.jsx` pages. No React or API access lives here so the
 * rules stay unit-testable.
 */

import type {
  AcademicPeriod,
  AcademicYear,
  ExaminationType,
  GradeLevel,
  SchoolClass,
  Subject,
} from '@/features/academics/types';
import {formatDate, formatDateTime} from '@/shared/format';
import type {
  CorrectionCounts,
  CreateMarkCorrectionRequestPayload,
  DistributionRow,
  EntryDraft,
  EntryValidation,
  ExamDetails,
  ExamResultsListing,
  ExaminationSessionRow,
  MarkCorrectionAuditEntry,
  MarkCorrectionRequest,
  MarksBadgeTone,
  MarksDropdownOption,
  MarksExamFilterValues,
  RosterCounters,
  RosterStudent,
  SessionRoster,
  TeacherExamination,
  TeacherExaminationFilters,
  TeacherExaminationsRead,
} from './types';

export const MARKS_PAGE_SIZE = 25;
export const MARKS_ROSTER_PAGE_SIZE = 10;
export const MARKS_ROSTER_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

export const EMPTY_MARKS_FILTERS: MarksExamFilterValues = {
  year: '',
  period: '',
  type: '',
  class: '',
  subject: '',
  status: '',
};

export const ASSESSMENT_STATUSES = [
  'present',
  'absent',
  'missing',
  'exempt',
] as const;

export const MARKS_EXPORT_RESULTS_NOTE =
  'Exporting results as CSV is not available in the Android app yet. Use the web portal to export exam results.';
export const MARKS_REPORT_CARD_NOTE =
  'Report card downloads are not available in the Android app yet. Use the web portal to download report cards.';
export const MARKS_IMPORT_TEMPLATE_NOTE =
  'Import template downloads are not available in the Android app yet. Use the web portal to download the template.';
export const MARKS_EXPORT_SESSION_NOTE =
  'Exporting session marks is not available in the Android app yet. Use the web portal to export marks.';
export const MARKS_BULK_IMPORT_NOTE =
  'Bulk CSV import is not available in the Android app yet. Use the web portal to preview and import marks.';

export const MARKS_READ_ONLY_NOTE =
  'This session is read-only. Published rows can be proposed for correction; a teacher never decides requests.';

export const MARKS_CORRECTION_READ_ONLY_NOTE =
  'Correction decisions are admin-only. This view is read-only for teachers.';

export const MARKS_CORRECTION_REQUEST_NOTE =
  'Your proposed value is recorded as a request. The mark stays unchanged until an authorized admin reviews it.';

const LOCKED_WORKFLOWS = new Set(['submitted', 'published', 'locked']);

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function sameId(
  left: number | string | null | undefined,
  right: number | string | null | undefined,
): boolean {
  return (
    left !== null &&
    left !== undefined &&
    right !== null &&
    right !== undefined &&
    String(left) === String(right)
  );
}

export function idOf(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const finite = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

export function marksDisplay(value: unknown, fallback = '—'): string {
  return value === null || value === undefined || value === ''
    ? fallback
    : String(value);
}

export function marksCount(value: unknown): string {
  const number = finite(value);
  if (number === null) {
    return '—';
  }
  return number.toLocaleString('en-US');
}

export function marksPercent(value: unknown): string {
  const number = finite(value);
  if (number === null) {
    return '—';
  }
  return `${number.toFixed(1)}%`;
}

export function formatMarksDate(value?: string | null): string {
  if (!value) {
    return '—';
  }
  return formatDate(value, 'dd MMM yyyy') || String(value);
}

export function formatMarksDateTime(value?: string | null): string {
  if (!value) {
    return 'Date unavailable';
  }
  return formatDateTime(value) || String(value);
}

export function statusBadgeTone(status?: string | null): MarksBadgeTone {
  const key = String(status || '')
    .toLowerCase()
    .replace(/\s+/g, '_');
  if (key === 'published' || key === 'submitted') {
    return 'green';
  }
  if (key === 'draft') {
    return 'purple';
  }
  if (key === 'pending_marks' || key === 'pending') {
    return 'amber';
  }
  if (key === 'upcoming' || key === 'in_progress') {
    return 'blue';
  }
  if (key === 'correction_request') {
    return 'red';
  }
  return 'grey';
}

export function statusLabel(status?: string | null): string {
  const key = String(status || '')
    .toLowerCase()
    .replace(/_/g, ' ');
  if (!key) {
    return '—';
  }
  return key.replace(/\b\w/g, char => char.toUpperCase());
}

export function statusText(status?: string | null): string {
  return statusLabel(status);
}

export function resultTone(status?: string | null): MarksBadgeTone {
  const key = String(status || '').toLowerCase();
  if (key === 'pass' || key === 'passed') {
    return 'green';
  }
  if (key === 'fail' || key === 'failed') {
    return 'red';
  }
  return 'amber';
}

export function workflowBadgeTone(status?: string | null): MarksBadgeTone {
  const key = String(status || '').toLowerCase();
  if (key === 'published' || key === 'submitted' || key === 'locked') {
    return 'green';
  }
  if (key === 'draft') {
    return 'amber';
  }
  if (key === 'upcoming' || key === 'in_progress') {
    return 'blue';
  }
  return 'grey';
}

export function correctionStatusTone(status?: string | null): MarksBadgeTone {
  const key = String(status || '').toLowerCase();
  if (key === 'approved') {
    return 'green';
  }
  if (key === 'rejected') {
    return 'red';
  }
  return 'amber';
}

export function resultLabel(row?: RosterStudent | null): string {
  const explicit = String(
    row?.result ?? row?.result_status ?? '',
  ).toLowerCase();
  if (explicit === 'pass' || explicit === 'passed') {
    return 'Passed';
  }
  if (explicit === 'fail' || explicit === 'failed') {
    return 'Failed';
  }
  const status = String(
    row?.status ?? row?.assessment_status ?? '',
  ).toLowerCase();
  if (status === 'absent') {
    return 'Absent';
  }
  if (status === 'exempt') {
    return 'Exempt';
  }
  if (status === 'missing') {
    return 'Pending';
  }
  if (row?.is_passed === true) {
    return 'Passed';
  }
  if (row?.is_passed === false) {
    return 'Failed';
  }
  return 'Pending';
}

export function markChange(request?: MarkCorrectionRequest | null): string {
  // A grade-only correction has no requested score. Number(null) is 0, which
  // would report a bogus score change that disagrees with the requested grade.
  const previous = request?.previous_score ?? request?.old_score;
  const requested = request?.requested_score;
  if (previous === null || previous === undefined) {
    return '—';
  }
  if (requested === null || requested === undefined) {
    return '—';
  }
  const prev = Number(previous);
  const next = Number(requested);
  if (!Number.isFinite(prev) || !Number.isFinite(next)) {
    return '—';
  }
  const delta = next - prev;
  return `${delta > 0 ? '+' : ''}${delta}`;
}

export function canEnterSession(
  session?: {can_enter?: boolean | null; workflow_status?: string | null} | null,
): boolean {
  if (session?.can_enter !== true) {
    return false;
  }
  return !LOCKED_WORKFLOWS.has(
    String(session.workflow_status || 'draft').toLowerCase(),
  );
}

export function sessionAction(session?: {
  can_enter?: boolean | null;
  workflow_status?: string | null;
  entered?: number | null;
} | null): 'Enter Marks' | 'Continue Draft' | 'Review Submission' | 'View Results' {
  const workflow = String(session?.workflow_status || 'draft').toLowerCase();
  if (workflow === 'published') {
    return 'View Results';
  }
  if (LOCKED_WORKFLOWS.has(workflow)) {
    return 'Review Submission';
  }
  if (canEnterSession(session)) {
    return Number(session?.entered) > 0 ? 'Continue Draft' : 'Enter Marks';
  }
  return 'View Results';
}

/** Flatten the teacher-scoped examination payload into one row per session. */
export function examinationRows(
  payload?:
    | TeacherExaminationsRead
    | TeacherExamination[]
    | null,
): ExaminationSessionRow[] {
  const examinations = asArray<TeacherExamination>(
    Array.isArray(payload) ? payload : payload?.examinations,
  );
  return examinations.flatMap(exam =>
    asArray<TeacherExamination['sessions'][number]>(exam?.sessions).map(
      session => {
        const legacyExam = exam as TeacherExamination & {
          id?: number | null;
          passing_marks?: number | null;
        };
        const examId = legacyExam.exam_id ?? legacyExam.id ?? 0;
        return {
          ...session,
          exam_id: examId,
          examination_name: exam.name || exam.exam_name || '',
          exam_type: exam.exam_type || exam.type_name || '',
          exam_type_id: exam.exam_type_id ?? exam.type_id ?? null,
          academic_year: exam.academic_year || exam.year_name || '',
          academic_year_id: exam.academic_year_id ?? exam.year_id ?? null,
          academic_period: exam.academic_period || exam.period_name || '',
          academic_period_id:
            exam.academic_period_id ?? exam.period_id ?? null,
          result_format:
            exam.result_format || session.result_format || '',
          grade_scale_id:
            session.grade_scale_id ?? exam.grade_scale_id ?? null,
          pending_corrections:
            session.pending_corrections ?? exam.pending_corrections ?? 0,
          // The session date is authoritative; the examination-level date is
          // only a fallback for payloads that predate the per-session field.
          exam_date: session.exam_date || session.date || exam.exam_date || null,
          exam_status: exam.status || null,
          workflow_status: session.workflow_status || 'draft',
          max_marks: session.max_marks ?? null,
          passing_marks:
            session.passing_marks ?? exam.passing_marks ?? null,
          status: session.status ?? null,
        };
      },
    ),
  );
}

/** Build documented query params from the UI filter strings. */
export function buildTeacherExaminationFilters(
  filters: MarksExamFilterValues,
): TeacherExaminationFilters {
  const result: TeacherExaminationFilters = {};
  const yearId = idOf(filters.year);
  if (yearId !== null) {
    result.year_id = yearId;
  }
  const periodId = idOf(filters.period);
  if (periodId !== null) {
    result.period_id = periodId;
  }
  const typeId = idOf(filters.type);
  if (typeId !== null) {
    result.type_id = typeId;
  }
  const classId = idOf(filters.class);
  if (classId !== null) {
    result.class_id = classId;
  }
  const subjectId = idOf(filters.subject);
  if (subjectId !== null) {
    result.subject_id = subjectId;
  }
  if (filters.status) {
    result.status = filters.status;
  }
  return result;
}

/** The academic-period endpoint is year-scoped server-side. */
export function activePeriodYearId(
  yearFilter: string,
  years?: AcademicYear[] | null,
): number | null {
  if (yearFilter) {
    return idOf(yearFilter);
  }
  const rows = asArray<AcademicYear>(years);
  const active = rows.find(year => year.is_active !== false) || rows[0];
  return active?.year_id != null ? idOf(active.year_id) : null;
}

export const periodYearId = activePeriodYearId;

export function uniqueOptions<T>(
  rows: T[] | null | undefined,
  valueOf: (row: T) => unknown,
  labelOf: (row: T) => unknown,
): MarksDropdownOption[] {
  const seen = new Set<string>();
  return asArray<T>(rows).reduce<MarksDropdownOption[]>((options, row) => {
    const value = valueOf(row);
    const label = labelOf(row);
    if (
      value === null ||
      value === undefined ||
      label === null ||
      label === undefined ||
      label === '' ||
      seen.has(String(value))
    ) {
      return options;
    }
    seen.add(String(value));
    options.push({value: String(value), label: String(label)});
    return options;
  }, []);
}

export function catalogOptions<T extends Record<string, unknown>>(
  rows: T[] | null | undefined,
  idKey: keyof T | string,
  labelKeys: string[] = ['name'],
): MarksDropdownOption[] {
  return uniqueOptions(
    rows,
    row => row?.[idKey as keyof T] ?? (row as {id?: unknown})?.id,
    row =>
      labelKeys
        .map(key => row?.[key as keyof T])
        .find(value => value !== null && value !== undefined && value !== ''),
  );
}

export function yearCatalogOptions(
  years?: AcademicYear[] | null,
): MarksDropdownOption[] {
  return catalogOptions(years as unknown as Record<string, unknown>[], 'year_id', [
    'name',
  ]);
}

export function periodCatalogOptions(
  periods?: AcademicPeriod[] | null,
): MarksDropdownOption[] {
  return catalogOptions(
    periods as unknown as Record<string, unknown>[],
    'period_id',
    ['name'],
  );
}

export function examTypeCatalogOptions(
  types?: ExaminationType[] | null,
): MarksDropdownOption[] {
  return catalogOptions(
    types as unknown as Record<string, unknown>[],
    'type_id',
    ['name'],
  );
}

export function classCatalogOptions(
  classes?: SchoolClass[] | null,
): MarksDropdownOption[] {
  return catalogOptions(
    classes as unknown as Record<string, unknown>[],
    'class_id',
    ['name', 'class_name'],
  );
}

export function subjectCatalogOptions(
  subjects?: Subject[] | null,
): MarksDropdownOption[] {
  return catalogOptions(
    subjects as unknown as Record<string, unknown>[],
    'subject_id',
    ['name', 'subject_name'],
  );
}

export function gradeLevelOptions(
  levels?: GradeLevel[] | null,
): MarksDropdownOption[] {
  return asArray<GradeLevel>(levels)
    .map(row => row.label)
    .filter((label): label is string => label != null && label !== '')
    .map(label => ({value: label, label}));
}

export function filterExaminationRows(
  rows: ExaminationSessionRow[] | null | undefined,
  filters: TeacherExaminationFilters = {},
  search = '',
): ExaminationSessionRow[] {
  const query = String(search || '')
    .trim()
    .toLocaleLowerCase();
  return asArray<ExaminationSessionRow>(rows).filter(row => {
    if (
      filters.year_id != null &&
      !sameId(row.academic_year_id, filters.year_id)
    ) {
      return false;
    }
    if (
      filters.period_id != null &&
      !sameId(row.academic_period_id, filters.period_id)
    ) {
      return false;
    }
    if (
      filters.type_id != null &&
      !sameId(row.exam_type_id, filters.type_id)
    ) {
      return false;
    }
    if (
      filters.class_id != null &&
      !sameId(row.class_id, filters.class_id)
    ) {
      return false;
    }
    if (
      filters.subject_id != null &&
      !sameId(row.subject_id, filters.subject_id)
    ) {
      return false;
    }
    if (filters.status != null && filters.status !== '') {
      // The API `status` filter names the examination status. Older payloads
      // only carry workflow status, so fall back to it rather than dropping
      // every row.
      const examStatus = row.exam_status ?? row.status;
      const compared =
        examStatus != null && examStatus !== ''
          ? examStatus
          : row.workflow_status;
      if (String(compared) !== String(filters.status)) {
        return false;
      }
    }
    if (!query) {
      return true;
    }
    return [
      row.examination_name,
      row.exam_type,
      row.academic_year,
      row.academic_period,
      row.class_name,
      row.subject_name,
    ].some(value =>
      String(value ?? '')
        .toLocaleLowerCase()
        .includes(query),
    );
  });
}

function explicitResult(row: RosterStudent): 'passed' | 'failed' | null {
  const result = String(
    row?.result ?? row?.result_status ?? '',
  ).toLowerCase();
  if (result === 'pass' || result === 'passed') {
    return 'passed';
  }
  if (result === 'fail' || result === 'failed') {
    return 'failed';
  }
  if (row?.is_passed === true) {
    return 'passed';
  }
  if (row?.is_passed === false) {
    return 'failed';
  }
  return null;
}

function hasEntry(row: RosterStudent): boolean {
  if (
    String(
      row?.status ?? row?.assessment_status ?? 'missing',
    ).toLowerCase() === 'missing'
  ) {
    return false;
  }
  return (
    row?.score != null ||
    row?.grade != null ||
    row?.grade_label != null ||
    row?.mark_id != null
  );
}

/**
 * Whole-grid counters. Roster `summary` wins; otherwise each value comes from
 * an explicit server field. Pass/fail is never derived from a grade label or
 * a locally chosen cutoff, and a missing row is never counted as a zero score.
 */
export function rosterCounters(
  roster?: SessionRoster | null,
): RosterCounters {
  const rows = asArray<RosterStudent>(roster?.students);
  const summary = roster?.summary || ({} as SessionRoster['summary']);
  const statuses = rows.map(row =>
    String(row?.status ?? row?.assessment_status ?? '').toLowerCase(),
  );
  const results = rows
    .map(explicitResult)
    .filter((result): result is 'passed' | 'failed' => result !== null);
  const max = finite(roster?.max_marks);
  let percentages = rows
    .map(row => finite(row?.percentage))
    .filter((value): value is number => value !== null);
  if (!percentages.length) {
    percentages = rows
      .map(row => {
        const score = finite(row?.score);
        const rowMax = finite(row?.max_marks) ?? max;
        return score !== null && rowMax !== null && rowMax > 0
          ? (100 * score) / rowMax
          : null;
      })
      .filter((value): value is number => value !== null);
  }
  const average = percentages.length
    ? round1(
        percentages.reduce((sum, value) => sum + value, 0) /
          percentages.length,
      )
    : null;

  return {
    total: finite(summary?.total) ?? rows.length,
    entered:
      finite(summary?.entered) ??
      rows.filter(hasEntry).length,
    missing:
      finite(summary?.missing) ??
      statuses.filter(status => status === 'missing').length,
    passed: results.length
      ? results.filter(result => result === 'passed').length
      : null,
    failed: results.length
      ? results.filter(result => result === 'failed').length
      : null,
    average,
    highest: percentages.length ? round1(Math.max(...percentages)) : null,
    lowest: percentages.length ? round1(Math.min(...percentages)) : null,
  };
}

const ASSESSMENT_LABELS: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  missing: 'Missing',
  exempt: 'Exempt',
};

export function assessmentLabel(status?: string | null): string {
  const key = String(status || '').toLowerCase();
  return ASSESSMENT_LABELS[key] || (status ? String(status) : '—');
}

/** CSS bars need counts from real rows; missing fields are skipped, not zeroed. */
export function distributionFromRows<T extends Record<string, unknown>>(
  rows: T[] | null | undefined,
  field: keyof T | string,
): DistributionRow[] {
  const counts = new Map<string, number>();
  for (const row of asArray<T>(rows)) {
    const value = row?.[field as keyof T];
    if (value === null || value === undefined || value === '') {
      continue;
    }
    const label = String(value);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return [...counts.entries()].map(([label, count]) => ({
    label,
    count,
    pct: total ? Math.round((100 * count) / total) : 0,
  }));
}

export function resultsDistribution(
  listing?: ExamResultsListing | null,
): {title: string; rows: DistributionRow[]} {
  const items = asArray<ExamResultsListing['items'][number]>(listing?.items);
  const total = listing?.total ?? 0;
  const isPartial = items.length < total;
  const gradeRows = distributionFromRows(
    items as unknown as Record<string, unknown>[],
    'grade',
  );
  if (gradeRows.length) {
    return {
      title: `Grade distribution${isPartial ? ' (This page)' : ''}`,
      rows: gradeRows,
    };
  }
  return {
    title: `Result distribution${isPartial ? ' (This page)' : ''}`,
    rows: distributionFromRows(
      items as unknown as Record<string, unknown>[],
      'result_status',
    ),
  };
}

export function correctionAuditTrail(
  request?: MarkCorrectionRequest | null,
): MarkCorrectionAuditEntry[] {
  return asArray<MarkCorrectionAuditEntry>(
    request?.audit_trail ??
      request?.audits ??
      request?.history ??
      request?.corrections,
  );
}

export function correctionCounts(
  requests?: MarkCorrectionRequest[] | null,
): CorrectionCounts {
  const rows = asArray<MarkCorrectionRequest>(requests);
  return {
    total: rows.length,
    pending: rows.filter(
      row => String(row.status).toLowerCase() === 'pending',
    ).length,
    approved: rows.filter(
      row => String(row.status).toLowerCase() === 'approved',
    ).length,
    rejected: rows.filter(
      row => String(row.status).toLowerCase() === 'rejected',
    ).length,
  };
}

export function filterCorrectionRequests(
  requests?: MarkCorrectionRequest[] | null,
  status = '',
): MarkCorrectionRequest[] {
  return asArray<MarkCorrectionRequest>(requests).filter(
    request => !status || String(request.status) === status,
  );
}

export function correctionStudentName(
  request?: MarkCorrectionRequest | null,
): string {
  if (!request) {
    return '—';
  }
  if (request.student_name) {
    return request.student_name;
  }
  if (request.student_id != null) {
    return `Student #${request.student_id}`;
  }
  return `Mark #${request.mark_id}`;
}

export function correctionExaminationName(
  request?: MarkCorrectionRequest | null,
): string {
  return marksDisplay(request?.exam_name || request?.examination_name);
}

export function examDetailsForSession(
  payload:
    | TeacherExaminationsRead
    | TeacherExamination[]
    | null
    | undefined,
  row?: ExaminationSessionRow | null,
): ExamDetails {
  const exams = asArray<TeacherExamination>(
    Array.isArray(payload) ? payload : payload?.examinations,
  );
  const exam = exams.find(item =>
    sameId((item as TeacherExamination & {id?: number}).exam_id ?? (item as TeacherExamination & {id?: number}).id, row?.exam_id),
  );
  const examId =
    (exam as (TeacherExamination & {id?: number}) | undefined)?.exam_id ??
    (exam as (TeacherExamination & {id?: number}) | undefined)?.id ??
    row?.exam_id ??
    null;
  return {
    ...(exam || {}),
    exam_id: examId,
    sessions: asArray<TeacherExamination['sessions'][number]>(
      exam?.sessions,
    ).map(session => ({...session, exam_id: examId})),
    selectedSessionId: row?.session_id ?? null,
  };
}

export function validateEntry(
  row: RosterStudent,
  draft: EntryDraft | undefined,
  gradeMode: boolean,
  rosterMaxMarks?: number | null,
): EntryValidation {
  const status = String(draft?.status || 'present').toLowerCase();
  if (status !== 'present') {
    return {assessment_status: status};
  }
  const value = draft?.value ?? '';
  if (gradeMode) {
    const gradeLabel = String(value).trim();
    if (!gradeLabel) {
      return {error: "Enter a grade from this examination's scale"};
    }
    return {assessment_status: status, grade_label: gradeLabel};
  }
  const raw = String(value).trim();
  if (raw === '') {
    return {error: 'Enter a score'};
  }
  const score = Number(raw);
  if (!Number.isInteger(score) || score < 0) {
    return {error: 'Enter a whole score of 0 or more'};
  }
  const max = Number(row.max_marks ?? rosterMaxMarks);
  if (Number.isFinite(max) && score > max) {
    return {error: `Score cannot exceed ${max}`};
  }
  return {assessment_status: status, score};
}

export function validationErrorMessage(
  validation: EntryValidation,
): string | null {
  return validation.error ?? null;
}

export function rowEditable(row: RosterStudent, canEdit: boolean): boolean {
  return (
    canEdit &&
    String(row.workflow_status || 'draft').toLowerCase() === 'draft' &&
    !row.is_withheld
  );
}

export function assessmentStatusesForStudents(
  students?: RosterStudent[] | null,
): string[] {
  const values = new Set<string>(ASSESSMENT_STATUSES);
  for (const row of asArray<RosterStudent>(students)) {
    if (row.assessment_status) {
      values.add(String(row.assessment_status));
    }
  }
  return [...values];
}

export function filterRosterStudents(
  students: RosterStudent[] | null | undefined,
  filters: {
    search?: string;
    statusFilter?: string;
    resultFilter?: string;
  } = {},
): RosterStudent[] {
  const query = String(filters.search || '')
    .trim()
    .toLocaleLowerCase();
  const statusFilter = filters.statusFilter || '';
  const resultFilter = filters.resultFilter || '';
  return asArray<RosterStudent>(students).filter(row => {
    if (
      statusFilter &&
      String(row.assessment_status ?? '').toLowerCase() !== statusFilter
    ) {
      return false;
    }
    if (resultFilter) {
      const label = resultLabel(row).toLowerCase();
      if (label !== resultFilter) {
        return false;
      }
    }
    if (!query) {
      return true;
    }
    return [row.name, row.admission_no].some(value =>
      String(value ?? '')
        .toLocaleLowerCase()
        .includes(query),
    );
  });
}

export function missingRosterRows(
  students?: RosterStudent[] | null,
): RosterStudent[] {
  return asArray<RosterStudent>(students).filter(
    row =>
      String(row.status ?? row.assessment_status ?? '').toLowerCase() ===
      'missing',
  );
}

export function missingSubmitMessage(
  missingRows: RosterStudent[],
  summaryMissing?: number | null,
): string {
  const names = missingRows.length
    ? missingRows
        .map(row => row.name || `Student #${row.student_id}`)
        .join(', ')
    : `${summaryMissing ?? 0} students`;
  return `${names} have no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.`;
}

export function reviewMissingNotice(missingCount: number): string {
  return `${missingCount} student${
    missingCount === 1 ? '' : 's'
  } still have no recorded entry. Missing marks are not treated as zero.`;
}

export function serverEntryValue(
  row: RosterStudent,
  gradeMode: boolean,
): string {
  const value = gradeMode ? row.grade : row.score;
  return value === null || value === undefined ? '' : String(value);
}

export function reconcileEntryDrafts(
  roster: SessionRoster | null | undefined,
  previous: Record<number, EntryDraft>,
  dirty: Record<number, boolean>,
  gradeMode: boolean,
): Record<number, EntryDraft> {
  const next: Record<number, EntryDraft> = {};
  if (!roster) {
    return next;
  }
  for (const row of asArray<RosterStudent>(roster.students)) {
    const key = row.student_id;
    const serverValue = serverEntryValue(row, gradeMode);
    const isDirty = Boolean(dirty[key]);
    next[key] = {
      status: isDirty
        ? previous[key]?.status ?? row.assessment_status ?? 'present'
        : row.assessment_status || 'present',
      value: isDirty ? previous[key]?.value ?? serverValue : serverValue,
    };
  }
  return next;
}

export function entryDraftFor(
  drafts: Record<number, EntryDraft>,
  studentId: number,
): EntryDraft {
  return drafts[studentId] ?? {status: 'present', value: ''};
}

export function buildCreateMarkPayload(
  sessionId: number | null,
  row: RosterStudent,
  validated: EntryValidation,
  fallbackSubjectId?: number | null,
): {
  session_id: number;
  student_id: number;
  subject_id: number;
  score?: number;
  grade_label?: string;
  assessment_status?: string;
} {
  const subjectId =
    idOf(row.subject_id ?? fallbackSubjectId) ?? 0;
  return {
    session_id: sessionId ?? 0,
    student_id: row.student_id,
    subject_id: subjectId,
    ...(validated.assessment_status != null
      ? {assessment_status: validated.assessment_status}
      : {}),
    ...(validated.score != null ? {score: validated.score} : {}),
    ...(validated.grade_label != null
      ? {grade_label: validated.grade_label}
      : {}),
  };
}

export function buildUpdateMarkPayload(
  validated: EntryValidation,
): {
  score?: number;
  grade_label?: string;
  assessment_status?: string;
} {
  return {
    ...(validated.assessment_status != null
      ? {assessment_status: validated.assessment_status}
      : {}),
    ...(validated.score != null ? {score: validated.score} : {}),
    ...(validated.grade_label != null
      ? {grade_label: validated.grade_label}
      : {}),
  };
}

export function buildCorrectionRequestPayload(
  markId: number,
  validated: EntryValidation,
  reason: string,
): CreateMarkCorrectionRequestPayload {
  return {
    mark_id: markId,
    ...(validated.assessment_status != null
      ? {assessment_status: validated.assessment_status}
      : {}),
    ...(validated.score != null ? {score: validated.score} : {}),
    ...(validated.grade_label != null
      ? {grade_label: validated.grade_label}
      : {}),
    reason: reason.trim(),
  };
}

export function validateCorrectionReason(reason: string): string | null {
  return reason.trim().length < 3
    ? 'Give a reason of at least 3 characters'
    : null;
}

export function resultsClassOptions(
  examinations?: TeacherExamination[] | null,
): MarksDropdownOption[] {
  const sessions = asArray<TeacherExamination>(examinations).flatMap(
    exam => asArray<TeacherExamination['sessions'][number]>(exam.sessions),
  );
  return uniqueOptions(
    sessions,
    row => row.class_id,
    row => row.class_name || `Class #${row.class_id}`,
  );
}

export function resultsSubjectOptions(
  examinations?: TeacherExamination[] | null,
): MarksDropdownOption[] {
  const sessions = asArray<TeacherExamination>(examinations).flatMap(
    exam => asArray<TeacherExamination['sessions'][number]>(exam.sessions),
  );
  return uniqueOptions(
    sessions,
    row => row.subject_id,
    row => row.subject_name || `Subject #${row.subject_id}`,
  );
}

export function accessibleExaminations(
  payload?: TeacherExaminationsRead | null,
): TeacherExamination[] {
  return asArray<TeacherExamination>(payload?.examinations).filter(
    exam => asArray(exam.sessions).length > 0,
  );
}

export function preferredResultsExamId(
  examinations?: TeacherExamination[] | null,
  current?: string | null,
): string {
  const rows = asArray<TeacherExamination>(examinations);
  if (!rows.length) {
    return '';
  }
  if (current && rows.some(exam => sameId(exam.exam_id, current))) {
    return String(current);
  }
  const preferred =
    rows.find(exam => exam.status === 'published') || rows[0];
  return String(preferred.exam_id);
}
