# Teacher Marks & Examinations Module (Phase 17)

Native teacher marks workspace mirroring the web
`pages/teacher/TeacherMarksDashboard.jsx` and
`pages/teacher/TeacherMarksEntry.jsx` flows. All UI uses the existing design
system and shared components (`SchoolersCard`, `SchoolersButton`,
`SchoolersBottomSheet`, `SchoolersConfirmationDialog`, `SchoolersDropdown`,
`SchoolersInput`, `SchoolersEmptyState`, `FormBanner`, etc.); no new native
dependencies were added.

**Location:** `src/features/marks/`

| File | Purpose |
|---|---|
| `types.ts` | Backend-aligned marks, roster, results, correction and filter contracts |
| `api.ts` | Endpoint wrappers for teacher examinations, rosters, mark writes, session submission, correction requests and exam results |
| `hooks.ts` | TanStack Query hooks and mutation hooks (mutations do not auto-invalidate; screens explicitly refetch after writes) |
| `utils.ts` | Pure helpers ported from the web portal: session flattening/filtering, catalogs, entry validation/payload builders, roster counters/filtering, distributions, correction helpers, status tones/labels and deferred-feature notices |
| `pagination.ts` | Local and server-side pagination hooks mirroring web `Pagination.jsx` |
| `screens/TeacherMarksDashboardScreen.tsx` | Overview, Examinations, Corrections and Results & Analytics dashboard with exam/correction/student-result sheets |
| `screens/TeacherMarksEntryScreen.tsx` | Session roster mark entry with save/submit/review, correction requests and deferred bulk tools |
| `components/MarksBadge.tsx` | Status/workflow/result/correction badge using the web marks tone palette |
| `components/MarksStatCard.tsx` | Summary card with marks tone palette (`blue`, `green`, `red`, `amber`, `purple`) |
| `components/MarksRetryNotice.tsx` | Inline error banner with explicit retry action |
| `components/MarksPager.tsx` | Range label (`Showing a–b of n students`), page-size dropdown and pagination controls |
| `components/ExamDetailsSheet.tsx` | Examination details with per-session metadata and actions |
| `components/CorrectionRequestSheet.tsx` | Correction request details, marks comparison, audit trail and read-only notice |
| `components/StudentResultSheet.tsx` | Student exam result details, per-subject rows, remarks, history and deferred report-card notice |
| `components/CorrectionFormSheet.tsx` | Teacher correction request form with reason validation and server error display |
| `components/ReviewMarksSheet.tsx` | Pre-submission review sheet with counters, student rows and missing-entry notice |

Academics support additions in `src/features/academics/` (`AcademicPeriod`,
`ExaminationType`, `GradeLevel`, `listAcademicPeriods`,
`listExaminationTypes`, `listGradeLevels` and matching query hooks) back the
dashboard filters and grade-mode entry.

## Endpoints

- `GET /teachers/me/responsibilities` — dashboard responsibilities header and
  `Enter Marks` gating (dashboard stays usable if this lookup fails; the error
  banner shows `Could not load teacher responsibilities: <message>` with retry).
- `GET /marks/teacher/examinations` — teacher-scoped examinations/sessions;
  forwards documented filters `year_id`, `period_id`, `type_id`, `class_id`,
  `subject_id`, `status`.
- `GET /marks/sessions/{session_id}/roster` — session roster, counters,
  result format, grade scale and marks.
- `POST /marks/session-marks` — create a mark row.
- `PATCH /marks/{mark_id}` — update an existing mark row.
- `POST /marks/sessions/{session_id}/submit` — submit session marks for review.
- `GET /marks/correction-requests` — teacher-visible correction requests.
- `POST /marks/correction-requests` — propose a correction for a published row.
- `GET /marks/exam-results/overview/{exam_id}?school_id` — results overview.
- `GET /marks/exam-results/{exam_id}` — paginated results listing with
  `page`, `page_size`, optional `class_id`, `subject_id`, `search` and
  `result_status=published`.
- `GET /marks/exam-results/{exam_id}/student/{student_id}?school_id` — student
  result details.
- `GET /marks/exam-results/student/{student_id}/history?school_id` — student
  exam history.
- Supporting lookups: `GET /academic-years`, `GET /academic-periods?year_id`,
  `GET /examination-types`, `GET /classes`, `GET /subjects` and
  `GET /grade-scales/{scale_id}/levels`.

Backend RBAC and school isolation remain authoritative; a teacher can only read
their assigned examinations/sessions and never decides correction requests.

## Dashboard behavior

- **Tabs**: `Overview`, `Examinations`, `Corrections` and
  `Results & Analytics` (`teacher-marks-tab-<tab>`).
- **Header actions**: `Enter Marks` and result export. `Enter Marks` opens the
  first accessible exam/session and stays disabled while teacher
  responsibilities are loading. Export CSV shows the informational notice
  `Exporting results as CSV is not available in the Android app yet. Use the
  web portal to export exam results.`
- **Examination filters**: Academic Year, Academic Period (scoped to the
  selected or active year), Examination Type, Class, Subject and Status
  (`''`, `draft`, `scheduled`, `in_progress`, `published`, `cancelled`), plus
  local search by examination/class/subject and a reset action. Server queries
  use the documented filters; local search and status fallback keep
  filtered payloads consistent.
- **Examinations tab**: summary cards (`upcoming`, `pending_marks`, `drafts`,
  `submitted`, `published`, `pending_corrections`), flattened session rows with
  workflow badge, period/class/subject/date meta and action button
  (`Enter Marks` / `Continue Draft` / `Review Submission` / `View Results`).
  `View Results` switches to Results with the row's examination selected;
  other actions navigate to `TeacherMarksEntry` with `{sessionId}`. Rows with
  pending corrections show `View Corrections`. The "more" action opens
  `ExamDetailsSheet`, whose actions close the sheet before navigating or
  switching tabs. Local pagination shows 25 sessions per page.
- **Overview tab**: summary cards plus the filtered session list; loading,
  error + retry and empty states keep cached data on background refetch
  failures and use `—` placeholders while loading/unavailable.
- **Corrections tab**: correction cards (`total`, `approved`, `rejected`,
  `pending`), status filter dropdown (`pending` / `approved` / `rejected` /
  `All statuses`) and correction rows. Opening a row shows
  `CorrectionRequestSheet` with student, examination, subject, exam date,
  previous/requested marks, computed change, reason, request metadata, audit
  trail and the admin-only notice. `View full history` refetches and refreshes
  the open request.
- **Results & Analytics tab**: accessible examinations with sessions,
  preferred selection (`published` first, else first), class/subject/search
  filters, summary cards (`total_students`, `results_published`,
  `incomplete_results`, `class_average`, `highest_score`), results listing
  (25 per page, server pagination), current-page grade/result distribution
  bars and a student result sheet with per-subject results, overall
  percentage/grade, remarks and history. Report card download shows:
  `Report card downloads are not available in the Android app yet. Use the
  web portal to download report cards.`
- **States**: queries render inline `FormBanner`/retry notices with messages
  `Could not load examinations: <message>`,
  `Could not load correction requests: <message>` and
  `Could not load examination results: <message>`; cached data stays visible
  when a background refetch fails.

## Marks entry behavior

- **Session header**: examination name, academic year/period, class, subject,
  maximum/passing marks and workflow badge. A `Back to Marks & Examinations`
  action returns to `TeacherMarks`. Sessions outside the teacher's scope show
  the `Session unavailable` empty state.
- **Read-only gating**: `canEdit` requires the session row to allow entry
  (`can_enter` and a non-locked workflow). Read-only sessions show
  `This session is read-only. Published rows can be proposed for correction; a
  teacher never decides requests.` and disable import/save/review/submit.
  Published rows with a `mark_id` expose `Request correction`.
- **Counters**: Total Students, Marks Entered, Pending, Passed, Failed,
  Average, Highest and Lowest. Server roster `summary` wins for
  total/entered/missing; pass/fail only counts explicit result fields; missing
  rows are never treated as zero; averages/percentiles use provided percentages
  or compute from score/max.
- **Roster controls**: search by name/admission number, assessment-status and
  result filters, local pagination (10 per page, page-size options 10/25/50),
  loading/error + retry/empty states. Editable rows are draft, non-withheld
  rows; present rows show score (or grade) inputs and status dropdowns.
- **Draft saving**: per-row `Save` appears when a row is dirty. Mark entry
  validates whole non-negative scores, max marks (`Score cannot exceed <max>`)
  and grade-mode labels (`Enter a grade from this examination's scale`).
  Creating/updating marks sends trimmed payloads, shows `Draft saved`, clears
  the row's dirty state and refetches the roster. Grade mode is selected from
  the roster or session `result_format` and loads grade levels from the
  session's grade scale.
- **Save Draft (save-all)**: saves all dirty rows in roster order, blocking on
  invalid drafts with `Fix the highlighted draft before saving all rows`,
  surfacing API errors, reporting `Some rows were still saving — try again in
  a moment` when a row is concurrently saving, and showing `All drafts saved`
  after refetching roster and examinations.
- **Review Marks**: saves dirty rows quietly first; validation/save failures
  show `Save or correct every edited row before reviewing`. On success opens
  `ReviewMarksSheet` with counters, student rows, missing-entry notice
  (`<n> student(s) still have no recorded entry. Missing marks are not treated
  as zero.`) and submit action.
- **Submit Marks**: saves dirty rows quietly first; failures show
  `Save or correct every edited row before submitting`. If rows are still
  missing (roster rows or summary missing count), a confirmation dialog
  explains the missing students with `Submit anyway`, otherwise submission
  proceeds directly. Success shows `Marks submitted for review` or
  `Submitted · missing: <ids>`; API errors render in the notice banner.
- **Correction requests**: `Request a mark correction` sheet prefills the
  current status/value, requires a reason of at least 3 characters, validates
  the corrected value (score or grade) and sends `{mark_id,
  assessment_status, score|grade_label, reason}`. Success shows `Correction
  request sent for review` and closes the sheet; API errors stay inline in the
  sheet. The informational notice explains that the mark stays unchanged until
  an authorized admin reviews it.
- **Deferred tools**: `Export` shows `Exporting session marks is not available
  in the Android app yet. Use the web portal to export marks.` `Import Marks`
  opens a bulk-import panel with `Bulk CSV import is not available in the
  Android app yet. Use the web portal to preview and import marks.` Download
  template and Export CSV show the template/session export notices.

## Deferred features

- **CSV result export** — no file-save/share dependency; informational notice
  on Results.
- **Report card PDF download** — no file-save/share dependency; informational
  notice on the student result sheet.
- **Import template download, CSV session export and bulk CSV import**
  (file picker, preview and commit) — no document-picker dependency;
  informational notices and read-only bulk panel on the entry screen.
- **Correction decisions** remain admin-only; teachers can only propose
  corrections and view read-only request details.

## Registration

- `src/app/navigation/types.ts`: `TeacherMarks: undefined` and
  `TeacherMarksEntry: {sessionId: number}` stack routes.
- `src/app/navigation/portalRegistry.ts`: teacher `marks` module is
  `implemented` with screen `TeacherMarks`.
- `src/app/navigation/PortalNavigator.tsx`: registers `TeacherMarks` and
  `TeacherMarksEntry`.
- `src/app/navigation/PortalShell.tsx`: `GraduationCap` icon; `TeacherMarksEntry`
  resolves drawer highlight and header title to the `TeacherMarks` module.

## Key testIDs

- Dashboard: `teacher-marks-{screen,enter,responsibilities-error,responsibilities-error-retry,tabs}`, `teacher-marks-tab-<tab>`, `marks-filters`, `marks-{year,period,type,class,subject,status}-filter`, `marks-search`, `marks-reset-filters`, `marks-exams-{loading,error,error-retry,empty}`, `marks-session-row-<id>`, `marks-session-status-<id>`, `marks-session-action-<id>`, `marks-session-more-<id>`, `marks-session-corrections-<id>`, `marks-sessions-pager`, `marks-summary-<key>`, `marks-summary-<key>-value`, `marks-overview-panel`, `marks-examinations-panel`, `marks-correction-cards`, `marks-correction-<key>`, `marks-correction-<key>-value`, `marks-correction-status-filter`, `marks-correction-row-<id>`, `marks-correction-view-<id>`, `marks-corrections-{panel,error,error-retry,empty}`, `marks-results-filters`, `marks-results-exam`, `marks-results-class`, `marks-results-subject`, `marks-results-search`, `marks-results-apply`, `marks-results-export`, `marks-results-exams-{loading,error}`, `marks-results-no-exam`, `marks-results-error`, `marks-results-error-retry`, `marks-results-summary`, `marks-results-stat-<key>`, `marks-results-stat-<key>-value`, `marks-results-panel`, `marks-results-{loading,empty}`, `marks-result-row-<student_id>`, `marks-result-view-<student_id>`, `marks-results-pager`, `marks-results-distribution`, `marks-distribution-<label>`, `marks-export-notice`.
- Sheets: `exam-details-sheet`, `exam-details-session-<id>`, `exam-details-action-<id>`, `exam-details-corrections-<id>`, `exam-details-close`; `correction-request-sheet`, `correction-request-student`, `correction-request-exam`, `correction-request-subject`, `correction-request-date`, `correction-request-previous`, `correction-request-requested`, `correction-request-change`, `correction-request-refresh`, `correction-request-close`, `correction-audit-<index>`; `student-result-sheet`, `student-result-download`, `student-result-error`, `student-result-retry`, `student-result-subject-<id>`, `student-result-history-<id>`, `student-result-no-history`.
- Entry: `marks-entry-{screen,back,unavailable,readonly,notice,session-strip,exam-name,workflow,counters,grid,search,status-filter,result-filter,import-toggle,export,loading,error,error-retry,empty,footer-actions,save-all,review,submit,submit-dialog,import-panel,import-notice,download-template,import-export}`, `marks-entry-counter-<key>`, `marks-entry-counter-<key>-value`, `marks-entry-row-<student_id>`, `marks-entry-score-<student_id>`, `marks-entry-grade-<student_id>`, `marks-entry-value-<student_id>`, `marks-entry-save-<student_id>`, `marks-entry-status-<student_id>`, `marks-entry-result-<student_id>`, `marks-entry-correction-<student_id>`, `marks-entry-grade-hint`, `marks-entry-pager`, `marks-entry-page-size`; `correction-form-sheet`, `correction-form-notice`, `correction-form-error`, `correction-status`, `correction-value`, `correction-reason`, `correction-submit`, `correction-cancel`; `review-marks-sheet`, `review-marks-close`, `review-marks-submit`, `review-marks-<stat>`, `review-marks-student-<id>`, `review-marks-missing`.

(Sheet close buttons use accessibility label `Close`; confirmation dialog buttons use their label text/accessibility label.)

## Tests

- `tests/features/marksUtils.test.ts` — 28 utility tests covering constants/notices, formatters, tones/labels, `markChange`, entry gating/actions, examination flattening/legacy aliases/date precedence, filters/catalogs/period year resolution, roster counters fallbacks, distributions, correction helpers, exam details, validation errors, row editability, roster filtering/missing notices, draft reconciliation, payload builders and results options/preferred exams.
- `tests/features/TeacherMarksDashboardScreen.test.tsx` — 10 screen tests covering responsibilities error/retry and `Enter Marks` gating, summary cards/session rows/actions/exam details, filter/search/reset and year-scoped periods, examination errors + retry, correction listing/filter/refresh, correction errors + retry, preferred results exam/analytics/student detail/report-card notice, results error/retry and student detail errors, results pagination/filter/search/export notice and the no-accessible-examination empty state.
- `tests/features/TeacherMarksEntryScreen.test.tsx` — 14 screen tests covering unavailable session/back navigation, examination error/retry, read-only published session with roster retry and disabled editing, draft create/update/status saves with validation/API errors, save-all validation/API failure/busy rows, review flow and sheet with missing dialog, submit validation/missing dialog/cancel/submit anyway/success/error, direct complete submission, correction request validation/success/API error, deferred notices/import panel, pagination/page-size/search/status/result filters, grade-mode entry/correction and empty roster state.
- `tests/core/portalRegistry.test.ts` — teacher `marks` module is available and maps to `TeacherMarks`.

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit --maxWorkers=1
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **50 suites / 662 tests**, `tsc --noEmit` clean, ESLint 0 errors /
0 warnings.
