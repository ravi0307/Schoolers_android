/**
 * Teacher Marks & Examinations contracts mirroring
 * `schoolers_backend/services/marks_service/schemas.py` and the web
 * `TeacherMarksDashboard.jsx` / `TeacherMarksEntry.jsx` flows.
 */

export interface TeacherExaminationSession {
  session_id: number;
  class_id: number;
  class_name: string | null;
  subject_id: number;
  subject_name: string | null;
  date: string | null;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  max_marks: number | null;
  passing_marks: number | null;
  status: string;
  workflow_status: string;
  can_enter: boolean;
  total_students: number;
  entered: number;
  missing: number;
  draft: number;
  submitted: number;
  published: number;
  pending_corrections: number;
  /** Optional result format returned by richer session payloads. */
  result_format?: string | null;
  grade_scale_id?: number | null;
}

export interface TeacherExamination {
  exam_id: number;
  name: string;
  exam_type: string | null;
  academic_year: string | null;
  academic_period: string | null;
  exam_date: string | null;
  status: string;
  result_format: string;
  grade_scale_id: number | null;
  sessions: TeacherExaminationSession[];
  pending_corrections: number;
  /** Optional legacy/payload aliases tolerated by the web workspace. */
  exam_name?: string | null;
  type_name?: string | null;
  type_id?: number | null;
  exam_type_id?: number | null;
  year_name?: string | null;
  year_id?: number | null;
  academic_year_id?: number | null;
  period_name?: string | null;
  period_id?: number | null;
  academic_period_id?: number | null;
  passing_marks?: number | null;
}

export interface TeacherExaminationSummary {
  total_examinations: number;
  upcoming: number;
  active: number;
  pending_marks: number;
  drafts: number;
  submitted: number;
  published: number;
  pending_corrections: number;
}

export interface TeacherExaminationsRead {
  examinations: TeacherExamination[];
  summary: TeacherExaminationSummary;
}

/** Query params accepted by `GET /marks/teacher/examinations`. */
export interface TeacherExaminationFilters {
  year_id?: number;
  period_id?: number;
  type_id?: number;
  class_id?: number;
  subject_id?: number;
  status?: string;
}

/** UI filter state for the marks workspace (all values are strings). */
export interface MarksExamFilterValues {
  year: string;
  period: string;
  type: string;
  class: string;
  subject: string;
  status: string;
}

/** One session row flattened from the teacher examinations payload. */
export interface ExaminationSessionRow extends Omit<TeacherExaminationSession, 'status'> {
  exam_id: number;
  examination_name: string;
  exam_type: string;
  exam_type_id: number | null;
  academic_year: string;
  academic_year_id: number | null;
  academic_period: string;
  academic_period_id: number | null;
  result_format: string;
  grade_scale_id: number | null;
  pending_corrections: number;
  exam_status: string | null;
  workflow_status: string;
  max_marks: number | null;
  passing_marks: number | null;
  /** Optional server aliases used by some payloads. */
  status?: string | null;
}

export type MarksSessionAction =
  | 'Enter Marks'
  | 'Continue Draft'
  | 'Review Submission'
  | 'View Results';

export interface RosterStudent {
  student_id: number;
  admission_no: string;
  name: string;
  mark_id: number | null;
  score: number | null;
  max_marks: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  workflow_status: string;
  is_withheld: boolean;
  attendance?: string;
  status?: string;
  /** Optional fields present in enriched payloads / web helpers. */
  subject_id?: number | null;
  subject_name?: string | null;
  remarks?: string | null;
  roll_no?: string | number | null;
  roll_number?: string | number | null;
  roll?: string | number | null;
  rollNumber?: string | number | null;
  result?: string | null;
  is_passed?: boolean | null;
  grade_label?: string | null;
}

export interface RosterSummary {
  total: number;
  entered: number;
  missing: number;
  absent: number;
  exempt: number;
  entered_pct: number;
  missing_pct: number;
}

export interface SessionRoster {
  session_id: number;
  class_id: number;
  subject_id: number;
  max_marks: number;
  result_format: string;
  grade_scale_id: number | null;
  students: RosterStudent[];
  summary: RosterSummary;
  last_saved: string | null;
  passing_marks?: number | null;
}

export interface CreateSessionMarkPayload {
  session_id: number;
  student_id: number;
  subject_id: number;
  score?: number;
  grade_label?: string;
  assessment_status?: string;
  term?: string;
}

export interface UpdateSessionMarkPayload {
  score?: number;
  grade_label?: string;
  assessment_status?: string;
  subject_id?: number;
  term?: string;
}

export interface MarkWriteResponse {
  mark_id: number;
  student_id: number;
  subject_id: number;
  term: string;
  score: number | null;
  max_marks: number | null;
  grade_level_id: number | null;
  result_format: string;
  workflow_status: string;
  assessment_status: string;
  result_status: string | null;
  is_withheld: boolean;
  examination_session_id: number | null;
}

export interface SubmitSessionMarksResponse {
  submitted: number;
  missing_student_ids: number[];
}

export interface MarkCorrectionAuditEntry {
  audit_id?: number | string | null;
  action?: string | null;
  status?: string | null;
  actor_name?: string | null;
  actor?: string | null;
  created_at?: string | null;
  note?: string | null;
  [key: string]: unknown;
}

export interface MarkCorrectionRequest {
  request_id: number;
  mark_id: number;
  requested_score: number | null;
  requested_grade_level_id: number | null;
  requested_assessment_status: string | null;
  reason: string;
  status: string;
  requested_by: number | null;
  requested_by_staff: number | null;
  decided_by: number | null;
  decision_note: string | null;
  created_at: string | null;
  /** Optional enrichment fields the raw backend list may omit. */
  student_id?: number | null;
  student_name?: string | null;
  admission_no?: string | null;
  class_name?: string | null;
  section?: string | null;
  exam_name?: string | null;
  examination_name?: string | null;
  subject_name?: string | null;
  exam_date?: string | null;
  previous_score?: number | null;
  old_score?: number | null;
  requested_grade_label?: string | null;
  requested_by_name?: string | null;
  actor_name?: string | null;
  audit_trail?: MarkCorrectionAuditEntry[] | null;
  audits?: MarkCorrectionAuditEntry[] | null;
  history?: MarkCorrectionAuditEntry[] | null;
  corrections?: MarkCorrectionAuditEntry[] | null;
}

export interface CreateMarkCorrectionRequestPayload {
  mark_id: number;
  score?: number;
  grade_label?: string;
  assessment_status?: string;
  reason: string;
}

export interface ExamResultsOverview {
  exam_id: number;
  exam_name: string;
  exam_status: string;
  total_students: number;
  results_published: number;
  incomplete_results: number;
  class_average: number | null;
  highest_score: number | null;
}

export interface ExamResultsListingParams {
  page: number;
  page_size: number;
  class_id?: number;
  subject_id?: number;
  search?: string;
  result_status?: string;
}

export interface ExamResultsStudentRow {
  student_id: number;
  admission_no: string;
  name: string;
  class_id: number;
  class_name: string;
  marks_obtained: number | null;
  maximum_marks: number | null;
  percentage: number | null;
  grade: string | null;
  result_status: string;
  is_withheld: boolean;
}

export interface ExamResultsListing {
  exam_id: number;
  exam_name: string;
  exam_status: string;
  items: ExamResultsStudentRow[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface SubjectWiseResult {
  subject_id: number;
  subject_name: string;
  max_marks: number | null;
  score: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  workflow_status: string;
  is_withheld: boolean;
}

export interface ExamOverallResult {
  obtained?: number | null;
  possible?: number | null;
  percentage?: number | null;
  grade?: string | null;
  incomplete?: boolean;
  subjects_counted?: number;
  subjects_total?: number;
  [key: string]: unknown;
}

export interface ExamResultsStudentDetail {
  exam_id: number;
  exam_name: string;
  exam_status: string;
  student_id: number;
  admission_no: string;
  name: string;
  class_id: number;
  class_name: string;
  subjects: SubjectWiseResult[];
  overall: ExamOverallResult;
  remarks: string | null;
}

export interface ExamResultsHistoryItem {
  exam_id: number;
  exam_name: string;
  exam_status: string;
  academic_year: string;
  period: string | null;
  overall_percentage: number | null;
  overall_grade: string | null;
  result_status: string;
}

export interface ExamResultsHistory {
  student_id: number;
  admission_no: string;
  name: string;
  class_id: number;
  class_name: string;
  history: ExamResultsHistoryItem[];
}

export interface EntryDraft {
  status: string;
  value: string;
}

export interface EntryValidation {
  error?: string;
  assessment_status?: string;
  score?: number;
  grade_label?: string;
}

export interface RosterCounters {
  total: number;
  entered: number;
  missing: number;
  passed: number | null;
  failed: number | null;
  average: number | null;
  highest: number | null;
  lowest: number | null;
}

export interface DistributionRow {
  label: string;
  count: number;
  pct: number;
}

export interface CorrectionCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export type MarksBadgeTone =
  | 'green'
  | 'red'
  | 'blue'
  | 'purple'
  | 'amber'
  | 'grey';

export interface ExamDetails extends Omit<Partial<TeacherExamination>, 'exam_id'> {
  exam_id: number | null;
  sessions: Array<TeacherExaminationSession & {exam_id: number | null}>;
  selectedSessionId?: number | null;
}

export interface MarksDropdownOption {
  value: string;
  label: string;
}

export interface TeacherMarksEntryParams {
  sessionId: number;
}
