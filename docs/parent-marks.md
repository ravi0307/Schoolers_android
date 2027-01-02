# Parent Marks & Examinations Module (Phase 18)

Native parent marks dashboard mirroring the web
`pages/parent/ParentMarks.jsx` flow. All UI uses the existing design
system and shared components (`SchoolersCard`, `SchoolersButton`,
`SchoolersBottomSheet`, `SchoolersDropdown`, `SchoolersSearchBar`,
`SchoolersEmptyState`, `FormBanner`, etc.); no new native
dependencies were added.

**Location:** `src/features/parent-marks/`

| File | Purpose |
|---|---|
| `types.ts` | Backend-aligned contracts for parent examinations, marks detail, report card, exam schedule and children list |
| `api.ts` | Endpoint wrappers for `/parent/marks`, `/parent/marks/:examId/student/:studentId`, `/parent/report/:studentId`, `/parent/exams/:studentId`, `/parents/me/children` |
| `hooks.ts` | TanStack Query hooks with proper query keys; mutations do not auto-invalidate (read-only module) |
| `utils.ts` | Pure helpers: formatters, status tones/labels, session flattening, filter builders, deferred-feature notices |
| `screens/ParentMarksScreen.tsx` | Main dashboard with Marks/Report Card/Exam Schedule tabs, filters, summary cards, session rows, and detail sheets |
| `components/MarksBadge.tsx` | Unified status badge using the web marks tone palette |
| `components/MarksStatCard.tsx` | Summary card with marks tone palette (`info`, `success`, `warning`, `danger`, `purple`) |
| `components/MarksRetryNotice.tsx` | Inline error banner with explicit retry action |
| `components/ParentMarksDetailSheet.tsx` | Student marks detail for a specific examination |
| `components/ParentReportCardSheet.tsx` | Full report card with overall and per-examination breakdown |
| `components/ParentExamScheduleSheet.tsx` | Student exam schedule with dates, times, rooms and seats |

Academics support additions in `src/features/academics/` (`AcademicPeriod`,
`ExaminationType`, `listAcademicPeriods`, `listExaminationTypes`
and matching query hooks) back the dashboard filters.

## Endpoints

- `GET /parents/me/children` — list of children for the parent (filter dropdown).
- `GET /parent/marks` — parent-scoped examinations/sessions; forwards documented filters `year_id`, `period_id`, `type_id`, `child_id`, `class_id`, `subject_id`, `status`.
- `GET /parent/marks/:examId/student/:studentId` — detailed marks for a specific student in a specific examination.
- `GET /parent/report/:studentId?year_id=` — report card for a student (optional academic year).
- `GET /parent/exams/:studentId?year_id=` — exam schedule for a student (optional academic year).

Backend RBAC and school isolation remain authoritative; a parent can only read
their own children's data. Tokens stay in Keystore; no client-side auth logic.

## Dashboard behavior

- **Tabs**: `Marks`, `Report Card`, `Exam Schedule` (`parent-marks-tab-<tab>`).
- **Header actions**: `Report Card` button opens the report card sheet (which contains overall grade, rank, and attendance); disabled whenever no child is selected.
- **Summary cards** (when data loads): `Total Exams`, `Upcoming`, `Results Published`, `Children`.
- **Filters**: Academic Year, Academic Period (disabled until an Academic Year is selected), Examination Type, Child, plus local search by examination/subject/class/child and a reset action. Server queries use the documented filters; local search keeps filtered payloads consistent.
- **Marks tab**: flattened session rows with workflow badge, child/class/subject/date meta, score/percentage/grade when the child's results are published and not withheld, result status badge, and `View Details` action (opens `ParentMarksDetailSheet`) under the same gate. Renders the full matching session list.
- **Report Card tab**: requires a child selected; shows overall average percentage and total examinations, then per-examination cards with subject rows (score/max marks or grade fallback, assessment status, result status). Selecting the tab does not open the report card sheet. `Download Report Card` button shows informational notice.
- **Exam Schedule tab**: `View Full Schedule` button (disabled whenever no child is selected) opens `ParentExamScheduleSheet` with all sessions for the selected child (date, time, subject, exam name, max/passing marks, room, seat).
- **States**: queries render inline `FormBanner`/retry notices with messages `Could not load marks: <message>`, `Could not load report card: <message>`, `Could not load exam schedule: <message>`, `Could not load children: <message>`; cached data stays visible when a background refetch fails. Empty states guide the user to select filters/children.

## Sheets behavior

### ParentMarksDetailSheet
- Opens from `View Details` on a published session row.
- Shows examination name, overall percentage, total score, grade, passed/total subjects.
- Per-subject rows with score, percentage, grade, assessment status badge, result status badge, and remarks.
- `Download Report Card` button shows informational notice inside the sheet.

### ParentReportCardSheet
- Opens from the header `Report Card` button (selecting the `Report Card` tab does not open this sheet).
- Shows overall average, total exams, overall grade, rank, attendance.
- Per-examination cards with subject breakdown (score/max marks with grade fallback, assessment status, result status).
- `Download Report Card` button shows informational notice.

### ParentExamScheduleSheet
- Opens from `View Full Schedule` button on Exam Schedule tab.
- Groups sessions by exam, then lists subject sessions with date, start/end time, max/passing marks, room, seat.
- `Export Schedule` button shows informational notice.

## Deferred features

- **Report card PDF download** — no file-save/share dependency; informational notice on report card sheets.
- **Exam schedule export** — no file-save/share dependency; informational notice on schedule sheet.

## Registration

- `src/app/navigation/types.ts`: `ParentMarks: undefined` stack route.
- `src/app/navigation/portalRegistry.ts`: parent `marks` module is `implemented` with screen `ParentMarks`.
- `src/app/navigation/PortalNavigator.tsx`: registers `ParentMarksScreen` for parent portal.
- `src/app/navigation/PortalShell.tsx`: `GraduationCap` icon (shared with `TeacherMarks`).

## Key testIDs

- Screen: `parent-marks-screen`, `parent-marks-summary`, `parent-marks-tabs`, `parent-marks-tab-<key>`, `parent-marks-filters`, `parent-marks-{year,period,type,child}-filter`, `parent-marks-search`, `parent-marks-reset-filters`, `parent-marks-{loading,error,error-retry,empty}`, `parent-marks-panel`, `parent-report-panel`, `parent-report-exam-<exam_id>`, `parent-report-download`, `parent-exams-panel`, `parent-marks-row-<session_id>-<child_id>`, `parent-marks-view-<session_id>-<child_id>`, `parent-marks-summary-<key>`, `parent-marks-view-report`, `parent-exams-open-schedule`, `parent-report-{no-child,loading,error,empty}`, `parent-exams-no-child`.
- Sheets: `parent-marks-detail-sheet`, `parent-marks-detail-{notice,error,retry}`, `parent-marks-subject-<subject_id>`, `parent-marks-download-report`; `parent-report-card-sheet`, `parent-report-card-{error,retry,download,download-notice}`, `parent-report-card-exam-<exam_id>`; `parent-exam-schedule-sheet`, `parent-exam-schedule-{error,retry,export,export-notice}`, `parent-exam-schedule-item-<exam_id>-<subject_id>`.
- Notice banners: `parent-marks-notice`, `parent-marks-children-error`, `parent-marks-error`, `parent-report-error`, `parent-report-empty`, `parent-exam-schedule-error`.

(Sheet close buttons use accessibility label `Close`; form submit/cancel buttons use their label text/accessibility label.)

## Tests

- `tests/core/portalRegistry.test.ts` — parent `marks` module is available and maps to `ParentMarks`.
- `tests/features/ParentMarksScreen.test.tsx` — child action gating, unpublished/withheld score hiding, detail/report-card assessment badges and grade fallbacks, and the in-sheet download notice.
- `tests/features/parentMarksUtils.test.ts` — calendar-date formatting, mark publication gates, and subject score/grade formatting.
- `tests/features/parentMarksApi.test.ts` — maps the shared children endpoint contract to the local filter shape.
- All test suites pass (53 suites / 677 tests).

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit --maxWorkers=1
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **53 suites / 677 tests**, `tsc --noEmit` clean, ESLint 0 errors / 0 warnings.