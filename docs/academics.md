# Academics Setup Module — Admin Classes, Subjects and Holidays (Phase 9)

Native admin academic-setup module mirroring the web pages
`AdminClasses.jsx`, `AdminSubjects.jsx` and `AdminHolidays.jsx`. All UI uses
the existing design system and shared components (`SchoolersCard`,
`SchoolersDropdown`, `SchoolersBottomSheet`, `SchoolersConfirmationDialog`,
`SchoolersButton`, `FormBanner`, etc.); no new native dependencies were added.

**Location:** `src/features/academics/`

| File | Purpose |
|---|---|
| `types.ts` | Contracts mirroring `schoolers_backend/services/academics_service` plus supporting reads (offerings, students page, teachers, academic years) |
| `api.ts` | Endpoint wrappers for classes, subjects, holidays, conflicts and supporting reads |
| `hooks.ts` | TanStack Query keys (`academicsKeys`) and hooks; mutations invalidate their own list key plus consumer caches (timetable/attendance classes or subjects, class offerings, student pages) |
| `utils.ts` | Pure helpers ported from the web holiday range utilities plus class/subject filtering and sorting (`filterClasses`, `filterSubjects`, option constants) |
| `index.ts` | Stable public surface for screens, hooks, types and helpers |
| `screens/AdminClassesScreen.tsx` | Classes list, filters, summaries, class drawer (details/students/subjects/teacher), create/edit/remove |
| `screens/AdminSubjectsScreen.tsx` | Subject catalog with KPIs, filters, local pagination, create/edit and activate/deactivate confirmations |
| `screens/AdminHolidaysScreen.tsx` | Holiday calendar, grouped list, KPIs, add/edit/remove with conflict checking |

## Shared endpoints

**Classes:**
- `GET /classes` — active classes only (`is_active = true`)
- `POST /classes`
- `PATCH /classes/{class_id}`
- `DELETE /classes/{class_id}`

**Subjects:**
- `GET /subjects`
- `POST /subjects`
- `PATCH /subjects/{subject_id}`
- `PATCH /subjects/{subject_id}/activate`
- `PATCH /subjects/{subject_id}/deactivate`

**Holidays:**
- `GET /holidays`
- `GET /holidays/conflicts?start_date=...&end_date=...[&exclude_holiday_id=...]`
- `POST /holidays`
- `PATCH /holidays/{holiday_id}`
- `DELETE /holidays/{holiday_id}`

**Supporting reads:**
- `GET /classes/{class_id}/subjects` — class offerings for the drawer Subjects
  tab (non-blocking background read, enabled only while a class is selected)
- `GET /students?class_id=...&page=<page>&page_size=25` — drawer Students tab
  (selected page is sent to the API and included in the query key)
- `GET /teachers` — class-teacher dropdown and staff-id → name resolution
- `GET /academic-years` — active-year scoping for the holidays list and KPIs
  (non-blocking; falls back to showing all holidays with an inline warning)

## Admin classes (`AdminClassesScreen`)

**Behaviour:**
- Header **Classes** with Refresh and **+ Add Class**; subtitle summarising the
  screen purpose.
- Four summary cards derived from all loaded classes: Total Classes, Students,
  With Class Teacher and Without Class Teacher.
- Filters card: search by class name, teacher dropdown, student-count band
  (`CLASS_STUDENT_COUNT_OPTIONS`) and sort (`CLASS_SORT_OPTIONS`), plus
  Apply/Clear Filters. Filtering/sorting is client-side via `filterClasses`.
- Class cards show name, initials avatar, class teacher (resolved from
  `class_teacher_staff_id` via the teachers list, `Not assigned` when missing),
  student count and View / Edit / Remove actions. The list renders all
  filtered classes (no class-list pagination).
- **Class drawer** (`admin-classes-details-sheet`) opens on View with tabs
  Details, Students, Subjects and Teacher:
  - Details: class identity, teacher, student count.
  - Students: server-paginated students from `usePaginatedStudents(classId,
    page)` with working Previous/Next pagination (the page resets when the
    class changes) plus loading, error + retry and empty states.
  - Subjects: class offerings from `useClassOfferings` with loading, error +
    retry and empty states (non-blocking background read).
  - Teacher: resolved class teacher from the teachers list.
- **Create/Edit sheet** (`SchoolersBottomSheet`): class-name input (required,
  trimmed) and optional class-teacher dropdown; empty teacher is sent as
  `null`. API failures render in the inline `FormBanner` for the current
  operation, and mutation errors reset when a new form session starts.
  Dismissal (backdrop, Close, Android Back, Cancel) is blocked while a save is
  pending, and completion is bound to the initiating form session so an old
  save cannot clear a replacement draft.
- **Remove** opens `SchoolersConfirmationDialog` and calls `deleteClass`;
  failures render inside the open dialog (`admin-classes-remove-error`) with
  retry and cancel still available.
- Loading, error + retry, empty and no-matching-filters states are handled.
- Teacher read failures do not block the class list; teacher labels fall back
  to `Not assigned`.

**Key testIDs:** `admin-classes-{screen,loading,error,empty,refresh,add,filters,search,teacher-filter,student-count-filter,sort-filter,apply-filters,clear-filters,list,summary-total,summary-students,summary-with-teacher,summary-without-teacher,form-sheet,form-save,form-error,name-input,teacher-dropdown,details-sheet,drawer-tab-<tab>,drawer-student-<id>,drawer-students-pagination,drawer-subject-<id>,remove-dialog,remove-error,card-<id>,view-<id>,edit-<id>,remove-<id>}`.

## Admin subjects (`AdminSubjectsScreen`)

**Behaviour:**
- Header **Subject Catalog** with **Add Subject**.
- Four KPI cards: Total Subjects, Active, Inactive and Classes Assigned
  (sum of `classes_assigned`).
- Filters card: search by name or code, status dropdown
  (`SUBJECT_STATUS_OPTIONS`), sort dropdown (`SUBJECT_SORT_OPTIONS`),
  Apply Filters, and Clear Filters (shown only when a filter is active).
  Filtering/sorting is client-side via `filterSubjects`; local pagination is
  10 per page and resets to page 1 when filters change.
- Subject cards show initials avatar, name, `#<id padded to 3>` · code ·
  classes-assigned count, optional description, Active/Inactive badge, Edit
  and Activate/Deactivate buttons.
- **Create/Edit sheet** (`SchoolersBottomSheet`): required subject name
  (trimmed, inline validation error), optional code (max 20 chars) and
  optional description (max 200 chars, multiline). Payload trims fields and
  omits empty optional values. API failures render in the inline `FormBanner`
  and keep the sheet open.
- **Activate / Deactivate** open `SchoolersConfirmationDialog` (primary for
  activate, danger for deactivate) and call the matching endpoint; failures
  render in `admin-subjects-toggle-error`.
- Loading, error + retry and empty states are handled (empty state
  distinguishes "no subjects yet" from "no matches for filters" and offers
  Add Subject).

**Key testIDs:** `admin-subjects-{loading,error,empty,add,kpi-total,kpi-active,kpi-inactive,kpi-classes,filters,search,status-filter,sort-filter,apply-filters,clear-filters,list,card-<id>,edit-<id>,activate-<id>,deactivate-<id>,pagination,form-sheet,form-save,form-error,name-input,code-input,description-input,toggle-error,activate-confirm,deactivate-confirm}`.

## Admin holidays (`AdminHolidaysScreen`)

**Behaviour:**
- Header **Holiday Calendar** with **Add Holiday**.
- Three KPI cards scoped to the active academic year (when available):
  Holidays, Upcoming and Days off, derived via `summarizeHolidays`; plus a
  **Next holiday** banner (range, days, countdown label).
- **Calendar card** with month title and holiday-day count; previous / Today /
  next month navigation using `shiftMonth`; a fixed 42-cell Sunday-first grid
  from `buildMonthGrid` with today/weekend styling and category emoji on
  holiday days. Pressing a holiday day opens the edit sheet for its group.
- **Holiday list** scoped to groups overlapping the active academic year
  (`groupsOverlappingYear`), or all groups when academic years are unavailable
  (with an inline warning). Consecutive same-occasion dates are collapsed into
  one group via `groupHolidayRows`. Each group card shows emoji, occasion,
  date range with day count, optional description, category badge, status
  badge (`Upcoming` / `Ongoing` / `Past`), and Edit / Remove actions.
- Empty list shows `SchoolersEmptyState` with an Add Holiday action.
- **Add/Edit sheet** (`SchoolersBottomSheet`): occasion (required), start date
  (`YYYY-MM-DD`), optional end date, category dropdown (`HOLIDAY_CATEGORIES`)
  and description. On save, `GET /holidays/conflicts` is checked first
  (excluding the row being edited); overlapping holidays, academic events or
  examination sessions open a confirmation dialog before writing. The checked
  payload and editing ID are snapshotted with the conflict result so “Save
  anyway” submits exactly what was checked. Closing/canceling the form or
  starting a new session invalidates any pending lookup, and the write is
  bound to the initiating session version (`getSessionVersion()`) so a
  replacement account can never submit the old draft. Payloads trim text and
  omit empty optional values; mutation errors reset for each new form session.
- **Remove** opens `SchoolersConfirmationDialog` and calls `deleteHoliday`;
  failures render inside the open dialog (`admin-holidays-delete-error`).
- Loading, error + retry and empty states are handled. Only `listHolidays`
  blocks the full-screen loader; the academic-years read is non-blocking
  (shows all holidays with an inline loading/fallback notice until it resolves)
  and a failure only shows the fallback warning.

**Key testIDs:** `admin-holidays-{loading,error,screen,add,kpi-total,kpi-upcoming,kpi-days,next,calendar-prev,calendar-today,calendar-next,day-<iso>,list,empty,group-<anchorId>,edit-<anchorId>,remove-<anchorId>,delete-error,form-sheet,form-save,form-error,occasion-input,start-input,end-input,category-input,description-input,conflict-confirm,remove-confirm}`.

## Scope and deferred items

- **PDF download / Print are web-only** (deferred); no export actions are
  shipped on these admin setup screens.
- Parent weekly attendance is deferred.
- Backend RBAC and school isolation remain authoritative. The admin
  navigation entries are available to the admin portal (Admin and Sub-Admin,
  matching backend `require_role("admin")`, which admits `subadmin`); tokens
  stay in Keystore.
- Supporting reads (`/teachers`, `/students`, `/academic-years`,
  `/classes/{id}/subjects`) live in `academics/api.ts` and should move when
  the people/enrollment modules ship.
- `GET /classes` returns active classes only; inactive classes are not shown
  on the native screen.

## Tests

- `tests/features/academicsUtils.test.ts` — 17 utility tests covering holiday
  date parsing, range length, category labels/tones/emoji, grouping
  (including gaps, occasion splits and fallback category), day count
  formatting, same-year and cross-year span formatting, status and countdown
  labels, year-scoped summaries with clipped days-off, date map, month grid,
  month shifts and class/subject filtering and sorting.
- `tests/features/AdminClassesScreen.test.tsx` — 15 screen tests covering
  loading, error + retry, empty state, summaries + cards + drawer tabs
  (details/students/subjects/teacher), search/clear filters, create with
  trimmed name, consumer cache invalidation, required-name validation, API
  error banner and error reset between form sessions, edit, remove
  confirmation and in-dialog failure, save-dismissal guards for create/update,
  and server-backed student pagination.
- `tests/features/AdminSubjectsScreen.test.tsx` — 13 screen tests covering
  loading, error + retry, empty state, KPIs + edit form prefill, search and
  clear filters, create with trimmed fields and consumer cache invalidation,
  API error banner, update, deactivate/activate confirmations, 10-per-page
  pagination, toggle error reset after retry and save-dismissal guard.
- `tests/features/AdminHolidaysScreen.test.tsx` — 11 screen tests covering
  holiday loading/error/list rendering and non-blocking academic-year loading,
  empty state, edit-form navigation, conflict snapshot confirmation, stale
  lookup cancellation, session-change write suppression, in-dialog removal
  failure and save error reset.
- `tests/core/portalRegistry.test.ts` — updated for the admin Classes,
  Holidays and Subjects portal entries and stack screens.
- `tests/design-system/components.test.tsx` — confirmation dialog inline error
  slot coverage.

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **31 suites / 420 tests**, `tsc --noEmit` clean, ESLint 0 errors /
0 warnings.
