# Timetable Module — Parent, Teacher and Admin (Phase 8)

Native timetable module mirroring the web timetable pages for the parent,
teacher and admin / sub-admin portals. All UI uses the existing design system
and shared components (`SchoolersCard`, `SchoolersDropdown`, `SchoolersBottomSheet`,
`SchoolersButton`, `FormBanner`, etc.); no new native dependencies were added.

**Location:** `src/features/timetable/`

| File | Purpose |
|---|---|
| `types.ts` | Timetable read/write contracts plus supporting reads (children, academic years, classes, subjects, periods, teachers, responsibilities, academic events) |
| `api.ts` | Endpoint wrappers: `/timetable/class/{id}[/week\|/day]`, `/timetable/teacher/me/week\|/day`, admin writes (`period`, `schedule`, `copy-from`, `entry`) and supporting reads |
| `hooks.ts` | TanStack Query keys/hooks (`timetableKeys`, read hooks, `useClassTimetables` for admin overview) and admin mutations that invalidate all `timetable` queries |
| `utils.ts` | Pure helpers ported from web `utils/timetableFlow.js`, `utils/teacherTimetable.js` and the three timetable pages: week/date maths, entry time resolution, payload building, parent/teacher/admin derivations |
| `components/WeekNavigator.tsx` | Shared previous / week range (with date jump) / this week / next toolbar |
| `screens/ParentTimetableScreen.tsx` | Parent child timetable dashboard |
| `screens/TeacherTimetableScreen.tsx` | Teacher timetable tabs (My Timetable, Daily Schedule, Class Timetable, Workload) |
| `screens/AdminTimetableScreen.tsx` | Admin weekly timetable editor, class cards/overview, copy/clear/delete flows |

## Shared endpoints

**Reads:**
- `GET /timetable/class/{class_id}` — recurring class template (admin class cards / overview)
- `GET /timetable/class/{class_id}/week?week_start=YYYY-MM-DD`
- `GET /timetable/class/{class_id}/day?day=YYYY-MM-DD`
- `GET /timetable/teacher/me/week?week_start=YYYY-MM-DD`
- `GET /timetable/teacher/me/day?day=YYYY-MM-DD`

**Admin writes:**
- `POST /timetable/class/{class_id}/period`
- `DELETE /timetable/class/{class_id}/schedule` (clear weekly schedule)
- `POST /timetable/class/{class_id}/copy-from/{source_class_id}`
- `PATCH /timetable/entry/{entry_id}`
- `PATCH /timetable/entry/{entry_id}/clear-override`
- `DELETE /timetable/entry/{entry_id}`

**Supporting reads** (kept here following the attendance/leave pattern until
those feature modules ship): `/parents/me/children`, `/academic-years`,
`/classes`, `/subjects`, `/periods`, `/teachers`,
`/teachers/me/responsibilities`, `/academic-events?year_id=...`.

All admin mutation hooks invalidate `timetableKeys.all()` on success so grids,
class cards and overview refresh together.

## Parent timetable (`ParentTimetableScreen`)

**Behaviour:**
- Header **Timetable** with Refresh. Child and Academic Year dropdowns default
  to the first linked child and the active academic year; changing the year
  moves the visible week into that year (today when inside the year, otherwise
  the year's start date).
- Shared `WeekNavigator` (previous / week range / this week / next).
- Four timetable-only KPI cards for the selected scope (today for the current
  week, otherwise the visible week): Total Classes, Completed (with percent),
  Next Class (subject + compact time) and School Hours (start – end with break
  summary). Weekly attendance KPIs are intentionally not included.
- **Today's Schedule** timeline for the current week with `Now`, `Done`,
  `Break` and `Upcoming` states; browsing another week shows a "Viewing another
  week" note with a "Back to this week" shortcut. Closed days and empty days
  show empty states.
- **Weekly / Daily** view toggle: weekly grid is period rows × visible days
  (Mon–Sat by default, Sunday only when it has entries/holiday) with cells for
  lessons, breaks, holidays and empty slots; daily view lists one day at a
  time from the day chips. Subject-less slots show `Unassigned Slot` unless the
  period is a routine break (all entries unassigned), which keeps its break
  title (e.g. `Lunch Break`); this applies to weekly, daily and Today's Schedule
  views. Moved lessons show their effective entry clock range in the weekly
  cell (`cell-<day>-<periodId>-time`).
- **School Hours** KPI is scoped to today whenever the current week is shown,
  even if today has no lessons.
- **Upcoming Classes** lists future subject lessons (first 3, View All / Show
  less) and **Schedule Updates** lists moved slots and non-break unassigned
  slots (first 2, View All / Show less).
- Periods, subjects and teachers are required supporting reads: after children
  load they show a loader, and failures show a retryable error
  (`parent-timetable-supporting-error`) whose retry refetches both supporting
  reads and the week.
- Loading, error + retry, empty and no-linked-children states are handled.
- PDF download and Print are web-only: buttons show an informational `Alert`
  ("Downloading the timetable as a PDF / Printing the timetable is only
  available in the web portal.").

**Key testIDs:** `parent-timetable-{refresh,child,year,export,print,week,loading,error,empty,kpi-total(-value),kpi-completed(-value),kpi-next(-value),kpi-hours(-value),today,timeline,view-week,view-day,grid,day-<day>,cell-<day>-<periodId>,daily-<key>,upcoming,upcoming-<key>,updates,update-<key>}`.

## Teacher timetable (`TeacherTimetableScreen`)

**Tabs:**
1. **My Timetable** — week navigator, stat strip, search + subject filter,
   weekly period × day grid with status-coloured lesson cards, subject legend
   and an entry detail bottom sheet (subject, class, period/time, academic
   context from `/academic-events`, notes). Entries expose
   `accessibilityLabel="<Subject>, <Class>, <Status>"` with statuses `Earlier`,
   `Current`, `Upcoming` (paused/holiday entries shown dimmed).
2. **Daily Schedule** — day navigator (previous / date / next / today; built on
   the same toolbar patterns, the weekly navigator testID is not rendered),
   day summary ("Today's summary" with current period, next up, classes),
   per-period timeline rows with statuses and a detail sheet.
3. **Class Timetable** — class dropdown derived from the teacher's authorized
   responsibilities (`teacherOwnedClassIds` + `buildTeacherClassOptions`),
   subject filter, and a day-column class grid (day columns list that day's
   entries, matching web). Class week read is only enabled when this tab is
   active and a class is selected.
4. **Workload** — stat strip, teaching-periods-by-weekday bars, subject-wise
   and class-wise workload breakdowns with percent shares, and a weekly
   summary. Empty panels when the week has no lessons.

- Effective entry times: lesson entries resolve their clock range and duration
  from the entry when set, falling back to the period row (missing entry times
  are resolved via the shared period lookup). Daily rows/summaries, current /
  next-period selection and weekly cards all use this effective interval; the
  weekly cell shows the entry time when it differs from the row
  (`cell-<day>-<periodId>-time`).
- Daily Schedule treats `is_holiday` or `is_school_day === false` as a closed
  day while preserving active holiday overrides; daily counts, total time and
  class groups only include active subject lessons (`subject_id != null` and
  `is_active_on_date !== false`). Next period prefers `Current`, otherwise the
  `Upcoming` entry with the earliest effective start.
- The week navigator and weekly subtitle span the active tab's visible columns
  (for example the class tab extends to Sunday when the class has Sunday
  entries).
- Class tab checks responsibilities and classes loading/error states before the
  empty-authorized-classes state, showing loading/error with retry.
- Header Refresh refetches the active tab's query; PDF download and Print are
  web-only informational alerts.
- Loading, error + retry, empty and no-responsibilities/classes states are
  handled. Day read is only enabled on the Daily Schedule tab.
- Entry detail sheet uses the same bottom-sheet component and shows academic
  events for the entry's date, including weekly events passed from the visible
  week.

**Key testIDs:** `teacher-timetable-{refresh,print,export,stat-<key>(-value),tab-<id>,week,day,day-prev,day-next,day-today,loading,error,empty,panel-<id>,search,subject-filter,grid,day-<day>,cell-<day>-<periodId>,cell-<day>-<periodId>-time,legend,day-row-<periodId>,class-select,class-subject-filter,class-grid,class-day-<day>,workload,subject-breakdown-<id>,class-breakdown-<id>,entry-sheet}`.

## Admin timetable (`AdminTimetableScreen`)

**Behaviour:**
- Header **Manage Timetable** with Refresh, Academic Year dropdown and shared
  `WeekNavigator`. Export PDF / Print are web-only informational alerts.
- Four KPI cards (Classes, Total Periods per Week, Scheduled, Unassigned) and a
  **Classes** card section with a Classes / Overview toggle:
  - Classes tab: search by class name and class cards showing teacher
    resolution and `N periods scheduled, M empty` (class teacher resolved from
    `class_teacher_staff_id` via the staff-id teacher map, mirroring web).
  - Overview tab: classes/periods-per-day/scheduled/unassigned KPIs and one
    row per class with coverage (`scheduled / total`), teacher and status;
    tapping a row selects that class and returns to the Classes tab.
  - School-wide capacity, overview totals and class-card counts derive from
    all loaded class templates plus configured periods, independent of the
    selected class (orphan periods included); the selected-class grid still
    renders only its own rows.
- **Weekly grid**: fixed period/time column plus visible day columns (Mon–Sat
  by default, Sunday only when it has entries/holiday), with day headers showing
  short day, date and academic-event labels (`Event`, `Exam period`, etc.),
  holiday markers and a school-closed notice banner. Period rows show `P1`,
  ordinal label and clock range; periods that are school-wide breaks (entries
  exist for that period and none has a subject) render as break bands that keep
  their label while each day cell stays pressable for edit/add/delete.
- Cells: lessons show subject, teacher, compact time and paused/`Extra class`
  badges on holidays; empty cells show `Empty`; closed-day empty cells show
  `School closed`. Tapping a cell or lesson opens the edit/add sheet.
- **Edit/Add sheet** (`SchoolersBottomSheet`):
  - Edit mode shows slot type (`Lesson` / `Non-teaching`), period/day details
    and Delete. `Add Period` from the toolbar opens a new-period draft whose
    day is editable and whose start/end default to the end of the last period
    row (+45 min), with editable time inputs.
  - Empty cells open create mode bound to the shared period row (`period_id`
    included in payload, day/time fixed); the toolbar Add Period omits
    `period_id` and sends the chosen day.
  - Subject dropdown includes `No subject — non-teaching slot`; clearing a
    lesson's subject shows a converting warning and disables the teacher field.
  - Teacher dropdown marks busy teachers (`Name (busy at this time)`) with an
    inline warning; saving validates required teacher for lessons, time ranges,
    class time conflicts (against all loaded class templates) and teacher
    availability. Holiday lessons show the holiday note and an `Extra class`
    override switch (`is_holiday_override` sent in update payloads).
  - Payloads built by `buildCreatePeriodPayload` / `buildUpdateEntryPayload`.
- **Copy / Clear / Delete** use confirmation bottom sheets:
  - Copy From Class: selects another class, calls `copyClassSchedule` and
    reports counts in the notice (`N periods copied ... · already filled ·
    skipped for a time clash · teacher slots left open`).
  - Clear: confirms removing the class's scheduled periods; notice
    `N periods cleared from <Class>`.
  - Delete: confirms removing the selected entry; notice `Period removed`.
  - Edit/clear/copy/delete actions bind the class id/name at initiation; if
    that class disappears on refresh (or a copy source becomes invalid) the
    pending sheet/dialog resets, and confirmations/notices use the bound class.
  - Action results and failures render in the inline `admin-timetable-notice`
    `FormBanner`. Clear/copy failures close their dialog so the notice is
    visible; delete failure keeps the edit sheet open and also shows a form
    error banner.
- Supporting read failures (classes, subjects, periods, teachers, academic
  years, events, class templates, week) surface in the error banner and
  `admin-timetable-retry` refetches everything. `Add Period` is disabled while
  periods are unavailable; save/delete/clear/copy are gated on the required
  reads/templates loading successfully. Break styling and busy-teacher hints
  are withheld until every class template has loaded.
- Time inputs are normalized before conflict checks and payloads, and the edit
  sheet validates with the shared time-range helper.
- Saving a new period refetches periods in addition to mutation invalidation.
- Loading, error + retry, no-classes, no-matching-classes, no-periods and
  empty-grid states are handled.
- Legend lists subject colours for subjects present in the loaded timetables
  plus `Empty`.

**Key testIDs:** `admin-timetable-{refresh,retry,year,week,print,export,kpi-<key>(-value),loading,error,empty,classes-empty,select-class,notice,class-section,class-tab-classes,class-tab-overview,class-search,class-card-<id>,overview-kpi-<key>(-value),overview-row-<id>,copy-open,copy-sheet,copy-source,copy-confirm,copy-cancel,add-period,clear-open,clear-dialog,clear-confirm,clear-cancel,timetable-card,sheet,save,cancel,delete,delete-dialog,delete-confirm,delete-cancel,slot-type,form-day,form-start,form-end,form-subject,form-teacher,form-override,form-error,converting-warning,teacher-busy,form-time-error,form-day-error,form-holiday-note,grid,day-<day>,period-<periodId>,cell-<day>-<periodId>,break-<periodId>,legend,holiday-notice}`.

## Scope and deferred items

- **PDF download / Print are web-only**: all three screens show an
  informational `Alert` noting these actions are only available in the web
  portal.
- Parent weekly attendance metrics are deferred; the parent KPI row is
  timetable-only (Total Classes, Completed, Next Class, School Hours).
- Supporting reads live in `timetable/api.ts` and should move when
  academics/people modules ship.
- Backend RBAC and school isolation remain authoritative; tokens stay in
  Keystore.

## Tests

- `tests/features/timetableUtils.test.ts` — 39 utility tests covering date/week
  helpers, week-column merging/visibility, time and payload builders, parent
  lessons/bounds/updates/upcoming/period rows/timeline, teacher filters/status/
  workload/breakdowns/daily counts/owned classes, and admin period rows/events/
  breaks/conflicts/drafts/validation/overview/legend helpers.
- `tests/features/ParentTimetableScreen.test.tsx` — 18 screen tests covering
  header + KPIs + timeline + weekly grid + upcoming/updates, week navigation,
  daily view, child/year switching, export/print alerts, refresh, loading,
  error + retry, empty states, supporting-read loader/errors with retry,
  unassigned vs routine breaks and current-week School Hours scope.
- `tests/features/TeacherTimetableScreen.test.tsx` — 20 screen tests covering
  weekly stats/grid/legend/detail sheet, search + subject filter, week
  navigation + empty week, daily timeline/summary/day navigation, class tab
  class derivation + filters, empty/loading/error states, workload
  stats/bars/breakdowns, refresh and export/print notices, effective entry
  times, closed-day active counts, active-tab week range and class-scope
  errors with retry.
- `tests/features/AdminTimetableScreen.test.tsx` — 34 screen tests covering
  header/KPIs/class cards/grid/holiday/legend, overview, class search/switch,
  week navigation, lesson create with teacher validation + busy warning, new
  period with time validation/day choice, holiday override edit, lesson →
  non-teaching conversion warning, busy teacher/class conflicts, delete,
  clear, copy, error notices, refresh/year events/export-print notices,
  loading/error/empty/no-period states, supporting-read failures with retry,
  template gating (including refetching), school-wide capacity, bound pending
  actions and editable break rows.
- `tests/core/portalRegistry.test.ts` — updated for parent, teacher and admin
  Timetable entries.

Full suite after review fixes: **27 suites / 363 tests**, `tsc --noEmit`
clean, ESLint 0 errors/0 warnings.
