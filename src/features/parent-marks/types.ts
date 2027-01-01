/**
 * Parent-scoped examination list item. Mirrors the web
 * `pages/parent/ParentMarks.jsx` examination list.
 */
export interface ParentExamination {
  exam_id: number;
  name: string;
  exam_type: string;
  academic_year: string;
  academic_period: string;
  exam_date: string;
  status: string;
  result_format: 'marks' | 'grade';
  grade_scale_id: number | null;
  sessions: ParentExaminationSession[];
  child_count: number;
  children: ParentExaminationChild[];
}

export interface ParentExaminationSession {
  session_id: number;
  class_id: number;
  class_name: string;
  subject_id: number;
  subject_name: string;
  date: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  max_marks: number;
  passing_marks: number;
  status: string;
  workflow_status: string;
  child_id: number;
  child_name: string;
  child_admission_no: string;
  mark_id: number | null;
  score: number | null;
  max_marks_obtained: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  workflow_status_child: string;
  is_withheld: boolean;
  attendance: string | null;
  remarks: string | null;
}

export interface ParentExaminationChild {
  child_id: number;
  child_name: string;
  admission_no: string;
  class_name: string;
  mark_id: number | null;
  score: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  is_withheld: boolean;
}

/**
 * Parent marks dashboard response.
 */
export interface ParentMarksRead {
  examinations: ParentExamination[];
  summary: ParentMarksSummary;
}

export interface ParentMarksSummary {
  total_examinations: number;
  upcoming: number;
  completed: number;
  results_published: number;
  total_children: number;
}

/**
 * Parent marks filters forwarded to the server.
 */
export interface ParentMarksFilters {
  year_id?: number | null;
  period_id?: number | null;
  type_id?: number | null;
  class_id?: number | null;
  subject_id?: number | null;
  status?: string;
  child_id?: number | null;
}

/**
 * Student marks detail for a specific examination.
 */
export interface ParentStudentMarksDetail {
  exam_id: number;
  exam_name: string;
  exam_type: string;
  academic_year: string;
  academic_period: string;
  exam_date: string;
  result_format: 'marks' | 'grade';
  grade_scale_id: number | null;
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  subjects: ParentSubjectMark[];
  overall: ParentOverallMarks;
}

export interface ParentSubjectMark {
  subject_id: number;
  subject_name: string;
  max_marks: number;
  passing_marks: number;
  score: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  is_withheld: boolean;
  remarks: string | null;
  rank: number | null;
}

export interface ParentOverallMarks {
  total_max_marks: number;
  total_score: number | null;
  overall_percentage: number | null;
  overall_grade: string | null;
  overall_result: string | null;
  total_subjects: number;
  passed_subjects: number;
  failed_subjects: number;
}

/**
 * Report card for a student.
 */
export interface ParentReportCard {
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  academic_year: string;
  academic_period: string;
  examinations: ParentReportCardExam[];
  overall: ParentReportCardOverall;
  attendance?: ParentReportCardAttendance;
}

export interface ParentReportCardExam {
  exam_id: number;
  exam_name: string;
  exam_type: string;
  exam_date: string;
  subjects: ParentReportCardSubject[];
  overall_percentage: number | null;
  overall_grade: string | null;
  overall_result: string | null;
  rank: number | null;
}

export interface ParentReportCardSubject {
  subject_id: number;
  subject_name: string;
  max_marks: number;
  passing_marks: number;
  score: number | null;
  percentage: number | null;
  grade: string | null;
  assessment_status: string;
  result_status: string | null;
  remarks: string | null;
}

export interface ParentReportCardOverall {
  total_examinations: number;
  average_percentage: number | null;
  overall_grade: string | null;
  final_result: string | null;
  rank: number | null;
}

export interface ParentReportCardAttendance {
  total_days: number;
  present_days: number;
  absent_days: number;
  percentage: number;
}

/**
 * Exam schedule for a student.
 */
export interface ParentExamSchedule {
  student_id: number;
  student_name: string;
  admission_no: string;
  class_name: string;
  academic_year: string;
  schedules: ParentExamScheduleItem[];
}

export interface ParentExamScheduleItem {
  exam_id: number;
  exam_name: string;
  exam_type: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  subject_id: number;
  subject_name: string;
  max_marks: number;
  passing_marks: number;
  room: string | null;
  seat_no: string | null;
}

/**
 * Parent's child for filter dropdown.
 */
export interface ParentChild {
  child_id: number;
  child_name: string;
  admission_no: string;
  class_name: string;
}

/**
 * Grade level for grade-mode examinations.
 */
export interface GradeLevel {
  level_id: number;
  scale_id: number;
  label: string;
  rank: number | null;
  min_score: number | null;
  max_score: number | null;
  description: string | null;
  grade_point: number | null;
  remark: string | null;
}

/**
 * Supported result formats.
 */
export type ResultFormat = 'marks' | 'grade';

/**
 * Assessment status values.
 */
export type AssessmentStatus =
  | 'present'
  | 'absent'
  | 'exempt'
  | 'missing'
  | 'withheld';

/**
 * Result status values.
 */
export type ResultStatus = 'passed' | 'failed' | null;

/**
 * Workflow status values.
 */
export type WorkflowStatus =
  | 'draft'
  | 'submitted'
  | 'published'
  | 'cancelled'
  | 'scheduled'
  | 'in_progress';

/**
 * Examination status values.
 */
export type ExaminationStatus =
  | 'draft'
  | 'scheduled'
  | 'in_progress'
  | 'published'
  | 'cancelled'
  | 'completed';