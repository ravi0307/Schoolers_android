import type {ParentExaminationSession} from '@/features/parent-marks/types';
import {
  formatMarksDate,
  formatSubjectScore,
  hasMarks,
  isResultsPublished,
} from '@/features/parent-marks/utils';

function makeSession(
  overrides: Partial<ParentExaminationSession> = {},
): ParentExaminationSession {
  return {
    session_id: 11,
    class_id: 3,
    class_name: 'Grade 5 - A',
    subject_id: 4,
    subject_name: 'Mathematics',
    date: '2026-06-15',
    exam_date: '2026-06-15',
    start_time: '09:00',
    end_time: '10:30',
    max_marks: 100,
    passing_marks: 35,
    status: 'published',
    workflow_status: 'published',
    child_id: 7,
    child_name: 'Asha Rao',
    child_admission_no: 'ADM-7',
    mark_id: 31,
    score: 80,
    max_marks_obtained: 100,
    percentage: 80,
    grade: 'A',
    assessment_status: 'present',
    result_status: 'passed',
    workflow_status_child: 'published',
    is_withheld: false,
    attendance: null,
    remarks: null,
    ...overrides,
  };
}

describe('parent marks utils', () => {
  it('keeps date-only examination dates on the same calendar day', () => {
    expect(formatMarksDate('2026-06-15')).toBe('15 Jun 2026');
    expect(formatMarksDate('2026-06-15T00:00:00')).toBe('15 Jun 2026');
    expect(formatMarksDate(null)).toBe('—');
    expect(formatMarksDate('not-a-date')).toBe('—');
  });

  it('only exposes marks when the child result is published and not withheld', () => {
    const published = makeSession();
    expect(hasMarks(published)).toBe(true);
    expect(isResultsPublished(published)).toBe(true);

    const draftChild = makeSession({
      workflow_status_child: 'draft',
      workflow_status: 'published',
      mark_id: 31,
      score: 91,
    });
    expect(hasMarks(draftChild)).toBe(false);
    expect(isResultsPublished(draftChild)).toBe(false);

    const submittedChild = makeSession({workflow_status_child: 'submitted'});
    expect(hasMarks(submittedChild)).toBe(false);
    expect(isResultsPublished(submittedChild)).toBe(false);

    const withheld = makeSession({is_withheld: true, score: 91});
    expect(hasMarks(withheld)).toBe(false);
    expect(isResultsPublished(withheld)).toBe(false);

    const publishedWithoutMark = makeSession({mark_id: null, score: null});
    expect(hasMarks(publishedWithoutMark)).toBe(false);
    expect(isResultsPublished(publishedWithoutMark)).toBe(false);
  });

  it('formats subject scores with a grade fallback for grade-only results', () => {
    expect(formatSubjectScore(82, 100, 'A')).toBe('82/100 · Grade: A');
    expect(formatSubjectScore(82, 100, null)).toBe('82/100');
    expect(formatSubjectScore(null, 100, 'B')).toBe('Grade: B');
    expect(formatSubjectScore(null, 100, null)).toBe('—');
  });
});
