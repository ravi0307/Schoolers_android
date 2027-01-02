import type {
  AcademicPeriod,
  AcademicYear,
  ExaminationType,
  GradeLevel,
  SchoolClass,
  Subject,
} from '@/features/academics/types';
import type {
  ExamResultsListing,
  MarkCorrectionRequest,
  RosterStudent,
  SessionRoster,
  TeacherExamination,
  TeacherExaminationsRead,
} from '@/features/marks/types';
import {
  ASSESSMENT_STATUSES,
  MARKS_BULK_IMPORT_NOTE,
  MARKS_CORRECTION_READ_ONLY_NOTE,
  MARKS_CORRECTION_REQUEST_NOTE,
  MARKS_EXPORT_RESULTS_NOTE,
  MARKS_EXPORT_SESSION_NOTE,
  MARKS_IMPORT_TEMPLATE_NOTE,
  MARKS_PAGE_SIZE,
  MARKS_READ_ONLY_NOTE,
  MARKS_REPORT_CARD_NOTE,
  MARKS_ROSTER_PAGE_SIZE,
  MARKS_ROSTER_PAGE_SIZE_OPTIONS,
  EMPTY_MARKS_FILTERS,
  accessibleExaminations,
  activePeriodYearId,
  asArray,
  assessmentLabel,
  assessmentStatusesForStudents,
  buildCorrectionRequestPayload,
  buildCreateMarkPayload,
  buildTeacherExaminationFilters,
  buildUpdateMarkPayload,
  canEnterSession,
  catalogOptions,
  classCatalogOptions,
  correctionAuditTrail,
  correctionCounts,
  correctionExaminationName,
  correctionStatusTone,
  correctionStudentName,
  distributionFromRows,
  entryDraftFor,
  examDetailsForSession,
  examTypeCatalogOptions,
  examinationRows,
  filterCorrectionRequests,
  filterExaminationRows,
  filterRosterStudents,
  formatMarksDate,
  formatMarksDateTime,
  gradeLevelOptions,
  idOf,
  markChange,
  marksCount,
  marksDisplay,
  marksPercent,
  missingRosterRows,
  missingSubmitMessage,
  periodCatalogOptions,
  preferredResultsExamId,
  reconcileEntryDrafts,
  resultLabel,
  resultTone,
  resultsClassOptions,
  resultsDistribution,
  resultsSubjectOptions,
  reviewMissingNotice,
  rosterCounters,
  rowEditable,
  sameId,
  serverEntryValue,
  sessionAction,
  statusBadgeTone,
  statusLabel,
  statusText,
  subjectCatalogOptions,
  uniqueOptions,
  validateCorrectionReason,
  validateEntry,
  validationErrorMessage,
  workflowBadgeTone,
  yearCatalogOptions,
} from '@/features/marks/utils';

function makeStudent(overrides: Partial<RosterStudent> = {}): RosterStudent {
  return {
    student_id: 1,
    admission_no: 'ADM001',
    name: 'Asha Rao',
    mark_id: null,
    score: null,
    max_marks: null,
    percentage: null,
    grade: null,
    assessment_status: 'missing',
    result_status: null,
    workflow_status: 'draft',
    is_withheld: false,
    ...overrides,
  };
}

function makeRoster(
  overrides: Partial<SessionRoster> & {students?: RosterStudent[]} = {},
): SessionRoster {
  return {
    session_id: 11,
    class_id: 3,
    subject_id: 4,
    max_marks: 100,
    result_format: 'marks',
    grade_scale_id: null,
    students: [],
    summary: {
      total: 0,
      entered: 0,
      missing: 0,
      absent: 0,
      exempt: 0,
      entered_pct: 0,
      missing_pct: 0,
    },
    last_saved: null,
    ...overrides,
  };
}

function makeExamination(
  overrides: Partial<TeacherExamination> = {},
): TeacherExamination {
  return {
    exam_id: 9,
    name: 'Midterm',
    exam_type: 'Term',
    academic_year: '2026-27',
    academic_period: 'Term 1',
    exam_date: '2026-03-15',
    status: 'published',
    result_format: 'marks',
    grade_scale_id: null,
    sessions: [
      {
        session_id: 11,
        class_id: 3,
        class_name: 'Grade 5 - A',
        subject_id: 4,
        subject_name: 'Mathematics',
        date: '2026-03-14',
        exam_date: '2026-03-14',
        start_time: '09:00',
        end_time: '10:30',
        max_marks: 100,
        passing_marks: 35,
        status: 'scheduled',
        workflow_status: 'draft',
        can_enter: true,
        total_students: 2,
        entered: 0,
        missing: 2,
        draft: 0,
        submitted: 0,
        published: 0,
        pending_corrections: 0,
      },
    ],
    pending_corrections: 0,
    ...overrides,
  };
}

function makeExaminationsRead(
  overrides: Partial<TeacherExaminationsRead> = {},
): TeacherExaminationsRead {
  return {
    examinations: [makeExamination()],
    summary: {
      total_examinations: 1,
      upcoming: 1,
      active: 0,
      pending_marks: 2,
      drafts: 1,
      submitted: 0,
      published: 0,
      pending_corrections: 1,
    },
    ...overrides,
  };
}

function makeCorrection(
  overrides: Partial<MarkCorrectionRequest> = {},
): MarkCorrectionRequest {
  return {
    request_id: 21,
    mark_id: 31,
    requested_score: 82,
    requested_grade_level_id: null,
    requested_assessment_status: null,
    reason: 'Recheck answer sheet',
    status: 'pending',
    requested_by: 7,
    requested_by_staff: 1,
    decided_by: null,
    decision_note: null,
    created_at: '2026-03-20T10:30:00',
    ...overrides,
  };
}

describe('marks constants and notices', () => {
  it('keeps page-size defaults and empty filters aligned with the web table', () => {
    expect(MARKS_PAGE_SIZE).toBe(25);
    expect(MARKS_ROSTER_PAGE_SIZE).toBe(10);
    expect(MARKS_ROSTER_PAGE_SIZE_OPTIONS).toEqual([10, 25, 50]);
    expect(EMPTY_MARKS_FILTERS).toEqual({
      year: '',
      period: '',
      type: '',
      class: '',
      subject: '',
      status: '',
    });
    expect(ASSESSMENT_STATUSES).toEqual([
      'present',
      'absent',
      'missing',
      'exempt',
    ]);
  });

  it('documents every deferred export/download workflow explicitly', () => {
    expect(MARKS_EXPORT_RESULTS_NOTE).toBe(
      'Exporting results as CSV is not available in the Android app yet. Use the web portal to export exam results.',
    );
    expect(MARKS_REPORT_CARD_NOTE).toBe(
      'Report card downloads are not available in the Android app yet. Use the web portal to download report cards.',
    );
    expect(MARKS_IMPORT_TEMPLATE_NOTE).toBe(
      'Import template downloads are not available in the Android app yet. Use the web portal to download the template.',
    );
    expect(MARKS_EXPORT_SESSION_NOTE).toBe(
      'Exporting session marks is not available in the Android app yet. Use the web portal to export marks.',
    );
    expect(MARKS_BULK_IMPORT_NOTE).toBe(
      'Bulk CSV import is not available in the Android app yet. Use the web portal to preview and import marks.',
    );
    expect(MARKS_READ_ONLY_NOTE).toBe(
      'This session is read-only. Published rows can be proposed for correction; a teacher never decides requests.',
    );
    expect(MARKS_CORRECTION_READ_ONLY_NOTE).toBe(
      'Correction decisions are admin-only. This view is read-only for teachers.',
    );
    expect(MARKS_CORRECTION_REQUEST_NOTE).toBe(
      'Your proposed value is recorded as a request. The mark stays unchanged until an authorized admin reviews it.',
    );
  });
});

describe('marks formatting and lookup helpers', () => {
  it('normalizes arrays and ids', () => {
    expect(asArray([1, 2])).toEqual([1, 2]);
    expect(asArray(null)).toEqual([]);
    expect(asArray({items: [1]})).toEqual([]);
    expect(sameId(1, '1')).toBe(true);
    expect(sameId(1, 2)).toBe(false);
    expect(sameId(null, '1')).toBe(false);
    expect(sameId(undefined, undefined)).toBe(false);
    expect(idOf('42')).toBe(42);
    expect(idOf('')).toBeNull();
    expect(idOf(null)).toBeNull();
    expect(idOf('abc')).toBeNull();
  });

  it('formats display, counts, percentages and dates', () => {
    expect(marksDisplay('Asha')).toBe('Asha');
    expect(marksDisplay(0)).toBe('0');
    expect(marksDisplay('')).toBe('—');
    expect(marksDisplay(null, 'N/A')).toBe('N/A');
    expect(marksCount(0)).toBe('0');
    expect(marksCount(1250)).toBe('1,250');
    expect(marksCount(null)).toBe('—');
    expect(marksCount('bad')).toBe('—');
    expect(marksPercent(82.5)).toBe('82.5%');
    expect(marksPercent('0')).toBe('0.0%');
    expect(marksPercent(undefined)).toBe('—');
    expect(formatMarksDate('2026-03-15')).toBe('15 Mar 2026');
    expect(formatMarksDate(null)).toBe('—');
    expect(formatMarksDateTime('2026-03-15T10:30:00')).toBe(
      '15 Mar 2026, 10:30 AM',
    );
    expect(formatMarksDateTime(null)).toBe('Date unavailable');
  });

  it('maps tones and labels for statuses, workflows and corrections', () => {
    expect(statusBadgeTone('published')).toBe('green');
    expect(statusBadgeTone('submitted')).toBe('green');
    expect(statusBadgeTone('draft')).toBe('purple');
    expect(statusBadgeTone('pending_marks')).toBe('amber');
    expect(statusBadgeTone('upcoming')).toBe('blue');
    expect(statusBadgeTone('in_progress')).toBe('blue');
    expect(statusBadgeTone('correction_request')).toBe('red');
    expect(statusBadgeTone('something_else')).toBe('grey');

    expect(statusLabel('in_progress')).toBe('In Progress');
    expect(statusLabel('pending_marks')).toBe('Pending Marks');
    expect(statusLabel('')).toBe('—');
    expect(statusText('published')).toBe('Published');

    expect(resultTone('passed')).toBe('green');
    expect(resultTone('Pass')).toBe('green');
    expect(resultTone('failed')).toBe('red');
    expect(resultTone('pending')).toBe('amber');
    expect(workflowBadgeTone('submitted')).toBe('green');
    expect(workflowBadgeTone('locked')).toBe('green');
    expect(workflowBadgeTone('draft')).toBe('amber');
    expect(workflowBadgeTone('upcoming')).toBe('blue');
    expect(workflowBadgeTone('other')).toBe('grey');
    expect(correctionStatusTone('approved')).toBe('green');
    expect(correctionStatusTone('rejected')).toBe('red');
    expect(correctionStatusTone('pending')).toBe('amber');
  });

  it('derives result labels from explicit fields only', () => {
    expect(resultLabel(makeStudent({result_status: 'passed'}))).toBe('Passed');
    expect(resultLabel(makeStudent({result: 'fail'}))).toBe('Failed');
    expect(resultLabel(makeStudent({assessment_status: 'absent'}))).toBe(
      'Absent',
    );
    expect(
      resultLabel(
        makeStudent({assessment_status: 'exempt', result_status: null}),
      ),
    ).toBe('Exempt');
    expect(
      resultLabel(
        makeStudent({assessment_status: 'missing', result_status: null}),
      ),
    ).toBe('Pending');
    expect(
      resultLabel(
        makeStudent({
          is_passed: true,
          result_status: null,
          assessment_status: 'present',
        }),
      ),
    ).toBe('Passed');
    expect(
      resultLabel(
        makeStudent({
          is_passed: false,
          result_status: null,
          assessment_status: 'present',
        }),
      ),
    ).toBe('Failed');
    expect(resultLabel(makeStudent({score: 99}))).toBe('Pending');
    expect(resultLabel(null)).toBe('Pending');
  });

  it('computes correction mark deltas without treating a missing score as zero', () => {
    expect(markChange(makeCorrection({previous_score: 60, requested_score: 72}))).toBe(
      '+12',
    );
    expect(markChange(makeCorrection({previous_score: 72, requested_score: 60}))).toBe(
      '-12',
    );
    expect(markChange(makeCorrection({old_score: 50, requested_score: 50}))).toBe(
      '0',
    );
    expect(markChange(makeCorrection({previous_score: null}))).toBe('—');
    expect(
      markChange(
        makeCorrection({
          previous_score: 70,
          requested_score: null,
          requested_grade_label: 'A',
        }),
      ),
    ).toBe('—');
    expect(markChange(null)).toBe('—');
  });

  it('gates entry by can_enter and locks submitted/published/locked workflows', () => {
    expect(
      canEnterSession({can_enter: true, workflow_status: 'draft'}),
    ).toBe(true);
    expect(
      canEnterSession({can_enter: true, workflow_status: 'in_progress'}),
    ).toBe(true);
    expect(
      canEnterSession({can_enter: true, workflow_status: 'submitted'}),
    ).toBe(false);
    expect(
      canEnterSession({can_enter: true, workflow_status: 'published'}),
    ).toBe(false);
    expect(
      canEnterSession({can_enter: true, workflow_status: 'locked'}),
    ).toBe(false);
    expect(canEnterSession({can_enter: false})).toBe(false);
    expect(canEnterSession(null)).toBe(false);

    expect(sessionAction({workflow_status: 'published'})).toBe('View Results');
    expect(sessionAction({workflow_status: 'submitted', can_enter: true})).toBe(
      'Review Submission',
    );
    expect(
      sessionAction({workflow_status: 'draft', can_enter: true, entered: 0}),
    ).toBe('Enter Marks');
    expect(
      sessionAction({workflow_status: 'draft', can_enter: true, entered: 3}),
    ).toBe('Continue Draft');
    expect(sessionAction({workflow_status: 'draft', can_enter: false})).toBe(
      'View Results',
    );
  });
});

describe('examination helpers', () => {
  it('flattens nested examinations and prefers the session date', () => {
    const rows = examinationRows(makeExaminationsRead());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      session_id: 11,
      exam_id: 9,
      examination_name: 'Midterm',
      exam_type: 'Term',
      academic_year: '2026-27',
      academic_period: 'Term 1',
      exam_date: '2026-03-14',
      result_format: 'marks',
      workflow_status: 'draft',
    });
  });

  it('supports legacy examination payload aliases and fallbacks', () => {
    const legacy = {
      examinations: [
        {
          id: 7,
      exam_name: 'Unit Test',
      type_id: 2,
      type_name: 'Weekly',
      year_id: 1,
      year_name: '2026-27',
      period_id: 4,
      period_name: 'Term 2',
      exam_date: '2026-02-01',
      status: 'scheduled',
      passing_marks: 30,
      sessions: [
        {
          session_id: 5,
          class_id: 3,
          class_name: 'Grade 5 - A',
          subject_id: 4,
          subject_name: 'Science',
          date: null,
          exam_date: null,
          start_time: null,
          end_time: null,
          max_marks: 60,
          passing_marks: null,
          status: null,
          workflow_status: null,
          can_enter: true,
          total_students: 1,
          entered: 0,
          missing: 1,
          draft: 0,
          submitted: 0,
          published: 0,
          pending_corrections: null,
        },
      ],
        },
      ],
      summary: {
        total_examinations: 1,
        upcoming: 0,
        active: 0,
        pending_marks: 1,
        drafts: 1,
        submitted: 0,
        published: 0,
        pending_corrections: 0,
      },
    } as unknown as TeacherExaminationsRead;

    const rows = examinationRows(legacy);
    expect(rows[0]).toMatchObject({
      session_id: 5,
      exam_id: 7,
      examination_name: 'Unit Test',
      exam_type: 'Weekly',
      exam_type_id: 2,
      academic_year_id: 1,
      academic_period: 'Term 2',
      academic_period_id: 4,
      exam_date: '2026-02-01',
      passing_marks: 30,
      pending_corrections: 0,
      workflow_status: 'draft',
    });

    expect(examinationRows(null)).toEqual([]);
    expect(examinationRows([])).toEqual([]);
    expect(examinationRows(makeExaminationsRead({examinations: []}))).toEqual(
      [],
    );
  });

  it('builds documented teacher examination query params', () => {
    expect(buildTeacherExaminationFilters(EMPTY_MARKS_FILTERS)).toEqual({});
    expect(
      buildTeacherExaminationFilters({
        year: '2',
        period: '4',
        type: '5',
        class: '6',
        subject: '7',
        status: 'published',
      }),
    ).toEqual({
      year_id: 2,
      period_id: 4,
      type_id: 5,
      class_id: 6,
      subject_id: 7,
      status: 'published',
    });
    expect(
      buildTeacherExaminationFilters({
        ...EMPTY_MARKS_FILTERS,
        year: 'abc',
      }),
    ).toEqual({});
  });

  it('resolves the academic-period year from filter or active year', () => {
    const years: AcademicYear[] = [
      {year_id: 1, name: '2025-26', is_active: false} as AcademicYear,
      {year_id: 2, name: '2026-27', is_active: true} as AcademicYear,
    ];
    expect(activePeriodYearId('1', years)).toBe(1);
    expect(activePeriodYearId('', years)).toBe(2);
    expect(activePeriodYearId('', [years[0]])).toBe(1);
    expect(activePeriodYearId('', [])).toBeNull();
    expect(activePeriodYearId('', null)).toBeNull();
  });

  it('builds dropdown options from catalogs with dedupe and fallbacks', () => {
    const years = [
      {year_id: 1, name: '2026-27'},
      {year_id: 2, name: '2027-28'},
    ] as unknown as AcademicYear[];
    expect(yearCatalogOptions(years)).toEqual([
      {value: '1', label: '2026-27'},
      {value: '2', label: '2027-28'},
    ]);
    expect(
      periodCatalogOptions([
        {period_id: 4, name: 'Term 1'},
      ] as unknown as AcademicPeriod[]),
    ).toEqual([{value: '4', label: 'Term 1'}]);
    expect(
      examTypeCatalogOptions([
        {type_id: 5, name: 'Midterm'},
      ] as unknown as ExaminationType[]),
    ).toEqual([{value: '5', label: 'Midterm'}]);
    expect(
      classCatalogOptions([
        {class_id: 6, name: 'Grade 5 - A'},
        {class_id: 7, name: '', class_name: 'Grade 5 - B'},
      ] as unknown as SchoolClass[]),
    ).toEqual([
      {value: '6', label: 'Grade 5 - A'},
      {value: '7', label: 'Grade 5 - B'},
    ]);
    expect(
      subjectCatalogOptions([
        {subject_id: 8, name: 'Mathematics'},
        {subject_id: 8, name: 'Duplicate'},
      ] as unknown as Subject[]),
    ).toEqual([{value: '8', label: 'Mathematics'}]);
    expect(
      gradeLevelOptions([
        {level_id: 1, label: 'A'},
        {level_id: 2, label: ''},
        {level_id: 3, label: 'B'},
      ] as unknown as GradeLevel[]),
    ).toEqual([
      {value: 'A', label: 'A'},
      {value: 'B', label: 'B'},
    ]);
    expect(
      uniqueOptions(
        [
          {id: null, name: 'Skip'},
          {id: 1, name: ''},
          {id: 2, name: 'Keep'},
        ],
        row => row.id,
        row => row.name,
      ),
    ).toEqual([{value: '2', label: 'Keep'}]);
    expect(
      catalogOptions([{id: 3, name: 'Via id'}], 'missing_key'),
    ).toEqual([{value: '3', label: 'Via id'}]);
  });

  it('filters flattened rows locally by filters, status fallback and search', () => {
    const first = examinationRows(
      makeExaminationsRead({
        examinations: [
          makeExamination({
            exam_id: 9,
            status: 'published',
            sessions: [
              {
                ...makeExamination().sessions[0],
                session_id: 11,
                class_id: 3,
                class_name: 'Grade 5 - A',
                subject_name: 'Mathematics',
              },
            ],
          }),
          makeExamination({
            exam_id: 10,
            name: 'Final',
            status: 'scheduled',
            sessions: [
              {
                ...makeExamination().sessions[0],
                session_id: 12,
                class_id: 4,
                class_name: 'Grade 6 - B',
                subject_name: 'Science',
                workflow_status: 'draft',
              },
            ],
          }),
        ],
      }).examinations,
    );
    expect(filterExaminationRows(first, {}, '')).toHaveLength(2);
    expect(filterExaminationRows(first, {class_id: 3})).toHaveLength(1);
    expect(filterExaminationRows(first, {subject_id: 4})).toHaveLength(2);
    expect(filterExaminationRows(first, {status: 'published'})).toHaveLength(1);
    expect(filterExaminationRows(first, {status: 'scheduled'})).toHaveLength(1);
    expect(filterExaminationRows(first, {}, 'science')).toHaveLength(1);
    expect(filterExaminationRows(first, {}, 'GRADE 6')).toHaveLength(1);
    expect(filterExaminationRows(first, {}, 'missing')).toEqual([]);

    // Rows without an exam status fall back to workflow status.
    const fallbackRow = {
      ...first[0],
      exam_status: null,
      status: null,
      workflow_status: 'draft',
    };
    expect(
      filterExaminationRows([fallbackRow], {status: 'draft'}),
    ).toHaveLength(1);
    expect(
      filterExaminationRows([fallbackRow], {status: 'published'}),
    ).toHaveLength(0);

    // Year, period, and type are server-filtered; missing optional IDs must
    // not drop rows that matched on the server.
    const missingOptionalIds = {
      ...first[0],
      academic_year_id: null,
      academic_period_id: null,
      exam_type_id: null,
    };
    expect(
      filterExaminationRows([missingOptionalIds], {
        year_id: 2,
        period_id: 5,
        type_id: 7,
      }),
    ).toHaveLength(1);
  });
});

describe('roster counters and distributions', () => {
  it('lets server roster summary win and counts only explicit pass/fail', () => {
    const roster = makeRoster({
      summary: {
        total: 5,
        entered: 4,
        missing: 1,
        absent: 0,
        exempt: 0,
        entered_pct: 80,
        missing_pct: 20,
      },
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 80,
          percentage: 80,
          result_status: 'passed',
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'present',
          score: 60,
          percentage: 60,
          result_status: 'failed',
        }),
        makeStudent({student_id: 3, assessment_status: 'missing'}),
      ],
    });
    expect(rosterCounters(roster)).toEqual({
      total: 5,
      entered: 4,
      missing: 1,
      passed: 1,
      failed: 1,
      average: 70,
      highest: 80,
      lowest: 60,
    });
  });

  it('falls back to row-level counters without inventing pass/fail or zero scores', () => {
    const roster = makeRoster({
      max_marks: 100,
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 80,
          result_status: 'passed',
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'absent',
          score: null,
          result_status: 'failed',
        }),
        makeStudent({
          student_id: 3,
          assessment_status: 'missing',
          score: null,
        }),
      ],
    });
    const fallbackRoster = {
      ...roster,
      summary: undefined,
    } as unknown as SessionRoster;
    expect(rosterCounters(fallbackRoster)).toEqual({
      total: 3,
      entered: 1,
      missing: 1,
      passed: 1,
      failed: 1,
      average: 80,
      highest: 80,
      lowest: 80,
    });

    const noResults = makeRoster({
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 50,
          max_marks: 100,
        }),
      ],
    });
    expect(
      rosterCounters({
        ...noResults,
        summary: undefined,
      } as unknown as SessionRoster),
    ).toMatchObject({
      total: 1,
      entered: 1,
      missing: 0,
      passed: null,
      failed: null,
      average: 50,
      highest: 50,
      lowest: 50,
    });

    // Summary with explicit null values renders as unknown rather than zero.
    const explicitUnknown = makeRoster({
      summary: {
        total: 2,
        entered: 1,
        missing: 1,
        absent: 0,
        exempt: 0,
        entered_pct: 50,
        missing_pct: 50,
      },
      students: [],
    });
    expect(rosterCounters(explicitUnknown)).toEqual({
      total: 2,
      entered: 1,
      missing: 1,
      passed: null,
      failed: null,
      average: null,
      highest: null,
      lowest: null,
    });

    expect(rosterCounters(null)).toEqual({
      total: 0,
      entered: 0,
      missing: 0,
      passed: null,
      failed: null,
      average: null,
      highest: null,
      lowest: null,
    });
  });

  it('uses provided percentages before computing them from score/max', () => {
    const provided = makeRoster({
      max_marks: 100,
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 40,
          percentage: 90,
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'present',
          score: 30,
          percentage: 60,
          is_passed: false,
        }),
      ],
    });
    expect(
      rosterCounters({
        ...provided,
        summary: undefined,
      } as unknown as SessionRoster),
    ).toMatchObject({
      average: 75,
      highest: 90,
      lowest: 60,
      passed: 0,
      failed: 1,
    });

    const computed = makeRoster({
      max_marks: 100,
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 40,
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'present',
          score: 30,
          max_marks: 50,
        }),
      ],
    });
    expect(
      rosterCounters({
        ...computed,
        summary: undefined,
      } as unknown as SessionRoster),
    ).toMatchObject({
      average: 50,
      highest: 60,
      lowest: 40,
    });

    const mixed = makeRoster({
      max_marks: 100,
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 80,
          percentage: 80,
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'present',
          score: 0,
          percentage: null,
        }),
        makeStudent({
          student_id: 3,
          assessment_status: 'missing',
          score: null,
          percentage: null,
        }),
      ],
    });
    expect(
      rosterCounters({
        ...mixed,
        summary: undefined,
      } as unknown as SessionRoster),
    ).toMatchObject({
      average: 40,
      highest: 80,
      lowest: 0,
    });
  });

  it('labels assessment statuses and builds distributions without zeroing blanks', () => {
    expect(assessmentLabel('present')).toBe('Present');
    expect(assessmentLabel('absent')).toBe('Absent');
    expect(assessmentLabel('missing')).toBe('Missing');
    expect(assessmentLabel('exempt')).toBe('Exempt');
    expect(assessmentLabel('medical')).toBe('medical');
    expect(assessmentLabel(null)).toBe('—');

    expect(
      distributionFromRows(
        [
          {grade: 'A'},
          {grade: 'A'},
          {grade: 'B'},
          {grade: null},
          {grade: ''},
        ],
        'grade',
      ),
    ).toEqual([
      {label: 'A', count: 2, pct: 67},
      {label: 'B', count: 1, pct: 33},
    ]);
    expect(distributionFromRows(null, 'grade')).toEqual([]);

    const fullListing = {
      exam_id: 9,
      exam_name: 'Midterm',
      exam_status: 'published',
      items: [
        {student_id: 1, grade: 'A'},
        {student_id: 2, grade: 'B'},
      ],
      total: 2,
      page: 1,
      page_size: 25,
      total_pages: 1,
    } as unknown as ExamResultsListing;
    expect(resultsDistribution(fullListing)).toEqual({
      title: 'Grade distribution',
      rows: [
        {label: 'A', count: 1, pct: 50},
        {label: 'B', count: 1, pct: 50},
      ],
    });

    const partialListing = {
      ...fullListing,
      total: 40,
      items: [{student_id: 1, grade: null, result_status: 'published'}],
    } as unknown as ExamResultsListing;
    expect(resultsDistribution(partialListing)).toEqual({
      title: 'Result distribution (This page)',
      rows: [{label: 'published', count: 1, pct: 100}],
    });
    expect(resultsDistribution(null)).toEqual({
      title: 'Result distribution',
      rows: [],
    });
  });
});

describe('correction helpers', () => {
  it('reads audit trail aliases and counts statuses', () => {
    const request = makeCorrection({
      audit_trail: [{audit_id: 1, action: 'Requested'}],
      audits: [{audit_id: 2, action: 'Audit'}],
    });
    expect(correctionAuditTrail(request)).toEqual([
      {audit_id: 1, action: 'Requested'},
    ]);
    expect(
      correctionAuditTrail(makeCorrection({history: [{audit_id: 3}]})),
    ).toEqual([{audit_id: 3}]);
    expect(
      correctionAuditTrail(makeCorrection({corrections: [{audit_id: 4}]})),
    ).toEqual([{audit_id: 4}]);
    expect(correctionAuditTrail(null)).toEqual([]);

    const requests = [
      makeCorrection({request_id: 1, status: 'pending'}),
      makeCorrection({request_id: 2, status: 'approved'}),
      makeCorrection({request_id: 3, status: 'rejected'}),
      makeCorrection({request_id: 4, status: 'pending'}),
    ];
    expect(correctionCounts(requests)).toEqual({
      total: 4,
      pending: 2,
      approved: 1,
      rejected: 1,
    });
    expect(correctionCounts(null)).toEqual({
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    });
    expect(filterCorrectionRequests(requests, 'approved')).toEqual([
      requests[1],
    ]);
    expect(filterCorrectionRequests(requests, '')).toEqual(requests);
    expect(filterCorrectionRequests(null)).toEqual([]);
  });

  it('renders student and examination fallbacks when enrichment is missing', () => {
    expect(
      correctionStudentName(makeCorrection({student_name: 'Asha Rao'})),
    ).toBe('Asha Rao');
    expect(
      correctionStudentName(makeCorrection({student_id: 8})),
    ).toBe('Student #8');
    expect(correctionStudentName(makeCorrection({student_id: null}))).toBe(
      'Mark #31',
    );
    expect(correctionStudentName(null)).toBe('—');
    expect(
      correctionExaminationName(makeCorrection({exam_name: 'Midterm'})),
    ).toBe('Midterm');
    expect(
      correctionExaminationName(makeCorrection({examination_name: 'Final'})),
    ).toBe('Final');
    expect(correctionExaminationName(makeCorrection())).toBe('—');
  });

  it('selects the examined session inside exam details', () => {
    const payload = makeExaminationsRead();
    const row = examinationRows(payload)[0];
    const details = examDetailsForSession(payload, row);
    expect(details.exam_id).toBe(9);
    expect(details.name).toBe('Midterm');
    expect(details.selectedSessionId).toBe(11);
    expect(details.sessions[0]).toMatchObject({
      session_id: 11,
      exam_id: 9,
    });

    // Falls back to the row's examination id when the payload lacks a match.
    const orphan = examDetailsForSession(
      makeExaminationsRead({examinations: []}),
      {...row, exam_id: 90},
    );
    expect(orphan.exam_id).toBe(90);
    expect(orphan.sessions).toEqual([]);
    expect(orphan.selectedSessionId).toBe(11);
  });
});

describe('entry validation and draft helpers', () => {
  it('validates marks and grade entries with the web error strings', () => {
    expect(
      validateEntry(makeStudent(), {status: 'absent', value: ''}, false),
    ).toEqual({assessment_status: 'absent'});
    expect(
      validateEntry(makeStudent(), {status: 'present', value: '  '}, false),
    ).toEqual({error: 'Enter a score'});
    expect(
      validateEntry(makeStudent(), {status: 'present', value: '1.5'}, false),
    ).toEqual({error: 'Enter a whole score of 0 or more'});
    expect(
      validateEntry(makeStudent(), {status: 'present', value: '-2'}, false),
    ).toEqual({error: 'Enter a whole score of 0 or more'});
    expect(
      validateEntry(makeStudent(), {status: 'present', value: 'abc'}, false),
    ).toEqual({error: 'Enter a whole score of 0 or more'});
    expect(
      validateEntry(
        makeStudent({max_marks: 50}),
        {status: 'present', value: '51'},
        false,
      ),
    ).toEqual({error: 'Score cannot exceed 50'});
    expect(
      validateEntry(
        makeStudent({max_marks: null}),
        {status: 'present', value: '51'},
        false,
        50,
      ),
    ).toEqual({error: 'Score cannot exceed 50'});
    expect(
      validateEntry(
        makeStudent({max_marks: 50}),
        {status: 'present', value: '50'},
        false,
      ),
    ).toEqual({assessment_status: 'present', score: 50});

    expect(
      validateEntry(
        makeStudent(),
        {status: 'present', value: '  '},
        true,
      ),
    ).toEqual({error: "Enter a grade from this examination's scale"});
    expect(
      validateEntry(
        makeStudent(),
        {status: 'present', value: ' A '},
        true,
      ),
    ).toEqual({assessment_status: 'present', grade_label: 'A'});
    expect(validationErrorMessage({error: 'Enter a score'})).toBe(
      'Enter a score',
    );
    expect(validationErrorMessage({assessment_status: 'present'})).toBeNull();
  });

  it('only allows draft, non-withheld rows to be edited while the session is editable', () => {
    expect(rowEditable(makeStudent(), true)).toBe(true);
    expect(rowEditable(makeStudent({workflow_status: 'submitted'}), true)).toBe(
      false,
    );
    expect(rowEditable(makeStudent({workflow_status: 'published'}), true)).toBe(
      false,
    );
    expect(rowEditable(makeStudent({is_withheld: true}), true)).toBe(false);
    expect(rowEditable(makeStudent(), false)).toBe(false);
  });

  it('collects assessment statuses and filters the roster', () => {
    const students = [
      makeStudent({
        student_id: 1,
        name: 'Asha Rao',
        admission_no: 'ADM001',
        assessment_status: 'present',
        result_status: 'passed',
      }),
      makeStudent({
        student_id: 2,
        name: 'Rahul Shah',
        admission_no: 'ADM002',
        assessment_status: 'absent',
        result_status: 'failed',
      }),
      makeStudent({
        student_id: 3,
        name: 'Meera Iyer',
        admission_no: 'ADM003',
        assessment_status: 'medical',
        result_status: null,
      }),
    ];
    expect(assessmentStatusesForStudents(students)).toEqual([
      'present',
      'absent',
      'missing',
      'exempt',
      'medical',
    ]);
    expect(assessmentStatusesForStudents(null)).toEqual([
      'present',
      'absent',
      'missing',
      'exempt',
    ]);
    expect(filterRosterStudents(students, {search: 'rahul'})).toEqual([
      students[1],
    ]);
    expect(filterRosterStudents(students, {search: 'adm003'})).toEqual([
      students[2],
    ]);
    expect(filterRosterStudents(students, {statusFilter: 'absent'})).toEqual([
      students[1],
    ]);
    expect(filterRosterStudents(students, {resultFilter: 'failed'})).toEqual([
      students[1],
    ]);
    expect(filterRosterStudents(students, {resultFilter: 'pending'})).toEqual([
      students[2],
    ]);
    expect(filterRosterStudents(students, {})).toEqual(students);
    expect(filterRosterStudents(null)).toEqual([]);
  });

  it('builds missing-student notices from names or summary counts', () => {
    const missing = [
      makeStudent({student_id: 1, name: 'Asha Rao', assessment_status: 'missing'}),
      makeStudent({student_id: 2, name: '', assessment_status: 'missing'}),
    ];
    expect(missingRosterRows(missing)).toEqual(missing);
    expect(
      missingRosterRows([
        makeStudent({status: 'missing'}),
        makeStudent({assessment_status: 'present'}),
      ]),
    ).toHaveLength(1);

    expect(missingSubmitMessage(missing, 0)).toBe(
      'Asha Rao, Student #2 have no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.',
    );
    expect(missingSubmitMessage([missing[0]], 1)).toBe(
      'Asha Rao has no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.',
    );
    expect(missingSubmitMessage([], 1)).toBe(
      '1 student has no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.',
    );
    expect(missingSubmitMessage([], 3)).toBe(
      '3 students have no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.',
    );
    expect(reviewMissingNotice(1)).toBe(
      '1 student still has no recorded entry. Missing marks are not treated as zero.',
    );
    expect(reviewMissingNotice(2)).toBe(
      '2 students still have no recorded entry. Missing marks are not treated as zero.',
    );
  });

  it('reconciles drafts with server values while preserving locally dirty rows', () => {
    const roster = makeRoster({
      students: [
        makeStudent({
          student_id: 1,
          assessment_status: 'present',
          score: 72,
          grade: 'B',
          workflow_status: 'draft',
        }),
        makeStudent({
          student_id: 2,
          assessment_status: 'absent',
          score: null,
          grade: null,
          workflow_status: 'draft',
        }),
      ],
    });
    expect(serverEntryValue(roster.students[0], false)).toBe('72');
    expect(serverEntryValue(roster.students[0], true)).toBe('B');
    expect(serverEntryValue(roster.students[1], false)).toBe('');

    expect(
      reconcileEntryDrafts(
        roster,
        {
          1: {status: 'present', value: '80'},
          2: {status: 'exempt', value: 'ignored'},
        },
        {1: true},
        false,
      ),
    ).toEqual({
      1: {status: 'present', value: '80'},
      2: {status: 'absent', value: ''},
    });

    expect(
      reconcileEntryDrafts(
        roster,
        {1: {status: 'absent', value: 'C'}},
        {1: true},
        true,
      ),
    ).toEqual({
      1: {status: 'absent', value: 'C'},
      2: {status: 'absent', value: ''},
    });

    expect(reconcileEntryDrafts(null, {}, {}, false)).toEqual({});
    expect(entryDraftFor({}, 9)).toEqual({status: 'present', value: ''});
    expect(
      entryDraftFor({9: {status: 'absent', value: ''}}, 9),
    ).toEqual({status: 'absent', value: ''});
  });

  it('builds create, update and correction payloads', () => {
    expect(
      buildCreateMarkPayload(
        11,
        makeStudent({student_id: 5, subject_id: 8}),
        {assessment_status: 'present', score: 72},
        4,
      ),
    ).toEqual({
      session_id: 11,
      student_id: 5,
      subject_id: 8,
      assessment_status: 'present',
      score: 72,
    });
    expect(
      buildCreateMarkPayload(
        11,
        makeStudent({student_id: 5, subject_id: null}),
        {assessment_status: 'present', grade_label: 'A'},
        4,
      ),
    ).toEqual({
      session_id: 11,
      student_id: 5,
      subject_id: 4,
      assessment_status: 'present',
      grade_label: 'A',
    });
    expect(
      buildCreateMarkPayload(
        null,
        makeStudent({student_id: 5}),
        {assessment_status: 'absent'},
        null,
      ),
    ).toEqual({
      session_id: 0,
      student_id: 5,
      subject_id: 0,
      assessment_status: 'absent',
    });

    expect(
      buildUpdateMarkPayload({assessment_status: 'present', score: 82}),
    ).toEqual({assessment_status: 'present', score: 82});
    expect(buildUpdateMarkPayload({assessment_status: 'exempt'})).toEqual({
      assessment_status: 'exempt',
    });

    expect(
      buildCorrectionRequestPayload(
        31,
        {assessment_status: 'present', score: 82},
        '  Recheck answer sheet  ',
      ),
    ).toEqual({
      mark_id: 31,
      assessment_status: 'present',
      score: 82,
      reason: 'Recheck answer sheet',
    });
    expect(
      buildCorrectionRequestPayload(
        31,
        {assessment_status: 'present', grade_label: 'A'},
        'Typo in grade',
      ),
    ).toEqual({
      mark_id: 31,
      assessment_status: 'present',
      grade_label: 'A',
      reason: 'Typo in grade',
    });

    expect(validateCorrectionReason(' ab ')).toBe(
      'Give a reason of at least 3 characters',
    );
    expect(validateCorrectionReason('abc')).toBeNull();
  });

  it('builds results filter options and selects accessible examinations', () => {
    const first = makeExamination({
      exam_id: 9,
      status: 'scheduled',
      sessions: [
        {
          ...makeExamination().sessions[0],
          class_id: 3,
          class_name: 'Grade 5 - A',
          subject_id: 4,
          subject_name: 'Mathematics',
        },
        {
          ...makeExamination().sessions[0],
          session_id: 12,
          class_id: 4,
          class_name: '',
          subject_id: 5,
          subject_name: '',
        },
      ],
    });
    const published = makeExamination({
      exam_id: 10,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 13,
          class_id: 3,
          class_name: 'Grade 5 - A',
          subject_id: 4,
          subject_name: 'Mathematics',
        },
      ],
    });
    const empty = makeExamination({exam_id: 11, sessions: []});

    expect(resultsClassOptions([first, published])).toEqual([
      {value: '3', label: 'Grade 5 - A'},
      {value: '4', label: 'Class #4'},
    ]);
    expect(resultsSubjectOptions([first, published])).toEqual([
      {value: '4', label: 'Mathematics'},
      {value: '5', label: 'Subject #5'},
    ]);
    expect(resultsClassOptions(null)).toEqual([]);

    const payload = makeExaminationsRead({
      examinations: [first, published, empty],
    });
    expect(accessibleExaminations(payload)).toEqual([first, published]);
    expect(accessibleExaminations(null)).toEqual([]);

    expect(preferredResultsExamId([first, published], '')).toBe('10');
    expect(preferredResultsExamId([first, published], '9')).toBe('9');
    expect(preferredResultsExamId([first], '')).toBe('9');
    expect(preferredResultsExamId([first], 'missing')).toBe('9');
    expect(preferredResultsExamId([], '9')).toBe('');
  });
});
