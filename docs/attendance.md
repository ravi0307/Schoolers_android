# Phase 5 Attendance Module

Native attendance for **parent** (read-only calendar + history), **teacher**
(class-teacher marking workflow) and **admin / sub-admin** (staff attendance).
All screens use the existing design system and shared components; no new
native dependencies were added.

**Location:** `src/features/attendance/`

| File | Purpose |
|---|---|
| `types.ts` | Backend-aligned attendance schemas plus supporting models (classes, holidays, leaves, children, staff) |
| `api.ts` | Endpoint wrappers. Supporting reads (`/academic-years`, `/holidays`, `/leave/mine`, `/parents/me/children`, `/classes`, `/teachers/me/responsibilities`, `/staff`, paginated `/students`) live here until their own modules land |
| `hooks.ts` | TanStack Query hooks, keys and mutations (including `useClassAttendanceTrend` via `useQueries`) |
| `utils.ts` | Status normalization, month bounds, holiday/leave maps, calendar day status, parent history rows, counts and percentage helpers |
| `screens/ParentAttendanceScreen.tsx` | Parent attendance dashboard |
| `components/ParentAttendanceCalendar.tsx` | Parent month calendar |
| `components/ParentAttendanceHistory.tsx` | Parent daily history list |
| `screens/TeacherAttendanceScreen.tsx` | Teacher attendance workspace |
| `screens/AdminAttendanceScreen.tsx` | Admin staff attendance |

## Parent attendance (`attendance` module)

**Endpoints:**
- `GET /parents/me/children`
- `GET /academic-years`
- `GET /holidays`
- `GET /leave/mine`
- `GET /attendance?student_id&date_from&date_to`

**Behaviour:**
- Mirrors the web child/year scoping: first linked child and active (or first)
  academic year are selected by default; attendance is requested for the full
  academic-year bounds. The selected calendar date is clamped into the
  academic year when the year changes.
- Leave matching uses `student_id` first. Legacy leaves without `student_id`
  fall back to `requester_name === selectedChild.name` only when that name is
  not shared by another linked child. Duplicate-name approved leaves stay
  unresolved rather than being attributed to the wrong child.
- Approved leave overrides the register mark on working days only. Holidays
  take precedence over everything; weekends and future dates never present an
  absence.
- History rows merge attendance and leave dates, filter to the academic year,
  exclude holiday/weekend/future absences, and sort newest first. Leave rows
  keep the leave reason as remarks.
- Summary cards show overall percentage, present/absent/leave days, working
  days, marked/remaining days; plus status distribution and monthly trend.
  Percentage caps at 100 and returns `—` when nothing is accounted for.
- The Download Report button opens an informational alert: PDF export is
  web-only for now.
- Every query has loading, error + retry, and empty states.

## Teacher attendance (`attendance` module)

**Endpoints:**
- `GET /teachers/me/responsibilities`, `GET /classes`
- `GET /attendance/classes/{id}/range?date_from&date_to` (month roll-up and trend)
- `GET /attendance/classes/{id}/sheet?date` (daily sheet)
- `GET /students` (paginated class roster via `listClassStudents`)
- `GET /attendance/history?student_id&class_id&date_from&date_to`
- `POST /attendance/sessions`, `POST /attendance/sessions/{id}/submit`
- `GET /attendance/corrections`, `POST /attendance/corrections`

**Scope rules:**
- Owned (editable) classes are `responsibilities.class_teacher_classes` plus
  any class whose `class_teacher_staff_id` (or legacy `class_teacher_id`)
  equals the signed-in staff id (`responsibilities.staff_id ??
  user.linkedPersonId`).
- Subject assignments are read-only: the screen shows the roll-up, trend and
  history, but no marking card.

**Marking workflow:**
- Month selection is clamped to today with `monthBounds` so `/range` and
  `/history` never request a future `date_to`. Trend covers the previous six
  months.
- Roll-up table supports search, present/absent presence filter and
  pagination; each row can open that student's history for the month.
- The daily sheet uses `SchoolersDatePicker` capped at today and merges the
  class roster with the saved sheet rows (`Present | Absent | Unmarked`).
- **Save draft** posts the full roster to `POST /attendance/sessions` and
  stores the returned `session_id`.
- **Submit sheet** re-saves unsaved edits first when needed, then calls
  `/sessions/{id}/submit`; it requires every roster student to be marked.
  Submitted/locked sessions, future dates, sheets owned by another staff
  member (`marked_by`) and non-owned classes are read-only.
- Corrections are available for rows on submitted/locked sheets. Because
  `AttendanceSheetRow` has no `attendance_id`, submit resolves it with
  `GET /attendance` for `{student_id, date_from: date, date_to: date}` and
  falls back to `GET /attendance/history`. Reason must be at least 3
  characters; requests are listed with pending/approved/rejected badges.

## Admin staff attendance (`attendance` module)

**Endpoints:**
- `GET /staff` (active staff only are offered for marking)
- `GET /attendance/staff?date_from&date_to` (selected day)
- `POST /attendance/staff/mark`

**Behaviour:**
- Date picker capped at today; future dates are rejected with validation
  before any mutation.
- Summary cards: total active staff, present, absent, on leave, half day and
  unmarked.
- Each staff card can be edited inline: status (`Present | Absent | On leave
  | Half day`), check-in, check-out and remarks. Times must match 24-hour
  `HH:MM` (optional seconds); blanks are sent as `null`. Unmarked staff also
  have a quick **Mark Present** action.
- Loading, error + retry, empty and success/error notice states are handled.

## Scope and deferred items

- Phase 5 admin attendance covers **staff** attendance; student attendance
  admin workflows are not part of this screen.
- Parent PDF report export is not native yet (web-only informational alert).
- Supporting reads live in `attendance/api.ts` and should move when
  academics/leave/people modules ship.
- Backend RBAC and school isolation remain authoritative; tokens stay in
  Keystore.

## Tests

`tests/features/attendanceUtils.test.ts` adds 20 utility tests covering status
normalization, workflow editability, month bounds/options, calendar grid,
holiday/leave maps, calendar day precedence, parent history filtering,
working-day counts and percentage math.

Full suite after Phase 5: **20 suites / 220 tests**, `tsc --noEmit` clean,
ESLint 0 errors/0 warnings.
