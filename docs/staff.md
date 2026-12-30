# Admin Staff Module (Phase 10B)

Native admin staff-management module mirroring the web page
`AdminStaff.jsx`. All UI uses the existing design system and shared components
(`SchoolersCard`, `SchoolersDropdown`, `SchoolersDatePicker`,
`SchoolersBottomSheet`, `SchoolersConfirmationDialog`, `SchoolersButton`,
`FormBanner`, `InfoList`, etc.); no new native dependencies were added.

**Location:** `src/features/staff/`

| File | Purpose |
|---|---|
| `types.ts` | Contracts mirroring `schoolers_backend/services/people_service` staff schemas, attendance staff records and web `api/people.js` / `api/attendance.js` wrappers |
| `api.ts` | Endpoint wrappers: `listStaff`, `createStaff`, `updateStaff`, `deleteStaff` |
| `hooks.ts` | TanStack Query keys (`staffKeys`), directory query, CRUD mutations and daily/history staff-attendance hooks |
| `utils.ts` | Pure normalization, RBAC helper, validation, dirty-check, payload, filter, summary, sort and date helpers ported from the web page |
| `index.ts` | Stable public surface for screens, hooks, types and helpers |
| `screens/AdminStaffScreen.tsx` | Directory with header, summary cards, filters, local pagination, staff cards, quick attendance, Mark All Present, details sheet and add/edit/remove flows |
| `components/StaffViewSheet.tsx` | Details bottom sheet with Profile, Attendance and Documents tabs |
| `components/StaffFormSheet.tsx` | Add / Edit form with validation, dirty tracking, discard confirmation and save-pending guards |

Shared validation helpers (`isValidPhone`, `isValidEmail`, `isValidAadhaar`,
`normalizeAadhaar`, `isNotFutureDate`) now live in
`src/shared/validation.ts`; `src/features/students/utils.ts` imports and
re-exports them so existing student code and tests are unchanged.

## Endpoints

- `GET /staff` — full staff directory.
- `POST /staff` — create a staff member (full trimmed payload).
- `PATCH /staff/{staff_id}` — update a staff member (full trimmed payload).
- `DELETE /staff/{staff_id}` — soft-deactivate a staff member (`204`).
- `GET /attendance/staff?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` — staff
  attendance for the applied day (`date_from === date_to`) and for the details
  history window (last 30 days ending at the applied date).
- `POST /attendance/staff/mark` — mark attendance for one staff member
  (quick Present/Absent toggle and details sheet) or all staff (Mark All
  Present).

The daily attendance query shares the `['attendance', 'staff', params]` cache
key with the admin attendance screen. Create/update/delete mutations invalidate
`['staff']` and `['attendance', 'staff-list']`; marking attendance invalidates
`['attendance', 'staff']`.

Backend RBAC (`require_role("admin")`, which also admits `subadmin`) and school
isolation remain authoritative; tokens stay in Keystore.

## RBAC parity

The screen mirrors the web UI rules:

- `canAssignSubAdmin = user?.role === 'admin'` — only school admins can assign
  the **Sub-Admin** role in the Add/Edit form. Sub-admins do not see that
  option unless the staff member being edited already has role category
  `Sub-Admin`.
- `canManageStaffRow(canAssignSubAdmin, person)` hides **Edit** / **Remove**
  (in cards and the details sheet) for rows whose role category is `Sub-Admin`
  when the signed-in actor is a sub-admin, while **View** and attendance
  marking remain available.

## Admin Staff screen (`AdminStaffScreen`)

**Behaviour:**
- Header **Staff Directory** with count badge (`N staff`), subtitle, applied
  date (e.g. `Wed, Dec 30, 2026`) and **Add Staff**.
- Four summary cards derived from *recorded* attendance only: Total Staff,
  Present, Absent and Not Marked, scoped to the current staff directory (removed
  staff no longer affect counts). Staff with no recorded row default to
  `Present` for display and the Present filter, are counted under Not Marked,
  and match the Not Marked filter.
- Filters card:
  - Search (name, email or `STAFF###` id), Role (categories plus custom titles
    for Other staff), Attendance Status (`Present` / `Absent`) and Attendance
    Date picker, plus **Apply Filters** and **Clear Filters**.
  - Draft filter values are only applied on **Apply Filters** (which also
    triggers the daily attendance fetch for the selected date).
  - **Clear Filters** resets search/role/status and returns the attendance date
    to today.
- Local pagination (10 / 20 / 50 per page) with range label and page-size
  dropdown; filtering resets to page 1 and the page clamps when rows shrink.
- Staff cards show initials avatar, name, `STAFF###` id, role badge, quick
  **Present** / **Absent** toggles, contact details and **View** / **Edit** /
  **Remove** actions (RBAC gated).
- Quick attendance toggles are optimistic with rollback on failure and an
  error notice (`Attendance marked as Present|Absent` on success). Display
  status and saved attendance maps are keyed by applied date, so a pending save
  from one date cannot overwrite or roll back another date's status; the
  previous date's map is not shown while a newly applied date loads.
- **Mark All Present** is disabled when nobody is absent or unmarked, asks for
  confirmation (`Mark all N staff members as Present for <date>? This cannot be
  undone.`), sends one bulk mark for the whole roster, shows inline dialog
  errors on failure and a success notice `Attendance saved — N marked present`.
- **Remove** opens a confirmation dialog (`Remove staff member`) with inline
  error display; success shows `Staff removed`.
- Loading, error + retry (`Could not load staff` / `Retry staff`), empty
  (`No staff members yet.` with Add Staff action) and no-match states are
  handled. A day-attendance fetch failure shows an inline error banner while
  the roster still defaults to Present.
- Add/Edit success shows a notice on the main screen: `<name> added` or
  `<name> updated`.

## Details sheet (`StaffViewSheet`)

Opened from View with a header (avatar, name, `STAFF###`, role and
Active/Inactive badges), RBAC-gated **Edit**, **Close** and three tabs:

- **Profile** — Personal Information (full name, DOB, gender, marital status,
  Aadhaar), Employment Information (staff id, role/designation, joining date,
  employment status, conditional Driving License), Contact Information (phone,
  email), Address Information (present, permanent) and Emergency Contact.
  Missing values show `Not provided`; dates render as `15 Aug 1990`.
- **Attendance** — summary stats from the last 30 days ending at the applied
  date (Present, Absent, Days recorded), Current Status card with **Mark
  Present** / **Mark Absent** actions, and a newest-first history list.
- **Documents** — explicit empty state (`No documents on file`); staff document
  storage is not part of the backend contract.
- While the history query is loading a loader is shown; history failures render
  an inline error banner without blocking the Profile tab.

## Add / Edit form (`StaffFormSheet`)

**Fields:** Full name (required), Role / Title (required dropdown: Teacher,
Pilot, Office Assistant, Other staff, and conditional Sub-Admin), Staff title
(required when Other staff), Driving License (required when Pilot), Phone,
Email ID, Date of birth (required, not future), Date of joining (optional, not
future and not before DOB), Marital status, Gender, Aadhaar number (12 digits,
normalized), Present address, Permanent address, Emergency contact.

**Validation (`validateStaffDraft`)** mirrors the web messages:
- `Full name is required`, `Select a role`, `Staff title is required`,
  `Use the Sub-Admin role option instead of a custom title` (for Other staff
  titles whose letters-only lowercase form is `subadmin`, e.g. `Sub-Admin` or
  `Sub Admin`), `Driving license number is required`, `Phone number is required` /
  `Phone must have 10 to 15 digits`, `Email ID is required` /
  `Enter a valid email address`, `Date of birth is required` /
  `Date of birth cannot be in the future`, `Joining date cannot be in the
  future` / `Joining date cannot be before the date of birth`,
  `Select a marital status`, `Select a gender`, `Aadhaar number is required` /
  `Aadhaar must be exactly 12 digits`, `Present address is required`,
  `Permanent address is required`, `Emergency contact number is required` /
  `Emergency number must have 10 to 15 digits`.

**Payload (`buildStaffPayload`)**: full trimmed payload on create and update;
`role` is the custom title for Other staff, the category otherwise; role change
away from Other staff clears the custom title; `driving_license` is sent only
for Pilot (otherwise `null`); empty joining date becomes `null`; Aadhaar is
normalized. Stored custom titles that contain `Teacher` or `Pilot` (e.g.
`Senior Teacher`, `Bus Pilot`) keep their display/filter category in the
directory but open in the edit form as Other staff with the original custom
title preserved, so routine edits keep the stored `role` and do not require a
driving license.

**Dismissal guards:**
- Cancel closes the form directly.
- Sheet Close/backdrop/Android Back on a dirty Add form opens
  `Discard this new staff member?`; on a dirty Edit form opens
  `Discard unsaved changes?`, both via `SchoolersConfirmationDialog`.
- Dismissal and duplicate saves are blocked while a save mutation is pending.

**Errors and notices:** API failures render in an inline error `FormBanner`
(`admin-staff-form-error`) and keep the form open.

## Scope and deferred items

- Staff document uploads/storage are deferred — the backend staff contract has
  no documents field, so the Documents tab shows an empty state.
- Marks, fees, routes and other role portal modules remain `planned` for later
  phases.
- The web's custom staff-title list is represented by the free-text Other staff
  title field plus existing custom titles surfaced in the Role filter.

## Key testIDs

`admin-staff-{screen,loading,error,empty,add,count,current-date,notice,attendance-error,summary-total,summary-present,summary-absent,summary-not-marked,filters,search,role-filter,attendance-filter,attendance-date-filter,apply-filters,clear-filters,list,range,pagination,page-size,card-<id>,view-<id>,edit-<id>,remove-<id>,attendance-present-<id>,attendance-absent-<id>,mark-all,mark-all-dialog,mark-all-error,remove-dialog,remove-error,details-sheet,details-avatar,details-close,details-edit,details-loading,details-history-error,details-tab-<profile|attendance|documents>,details-mark-present,details-mark-absent,attendance-stat-<present|absent|recorded>,documents-empty,form-sheet,form-save,form-cancel,form-error,form-notice,name-input,role-input,custom-role-input,driving-license-input,phone-input,email-input,dob-input,joining-input,marital-status-input,gender-input,aadhaar-input,present-address-input,permanent-address-input,emergency-contact-input,discard-dialog}`.

(Backdrop/Close on the sheet use accessibility label `Close`.)

## Tests

- `tests/features/staffUtils.test.ts` — 16 utility tests covering role
  category/custom-title normalization and legacy field fallbacks, id/label/
  tone/employment helpers, Sub-Admin RBAC helpers and role options, draft
  conversion, custom-title preservation for edit drafts and payloads,
  validation messages (including conditional Staff title, Sub-Admin custom
  title rejection, Driving License and joining-date rules), trimmed payload
  construction, dirty detection, role filter options, filtering (including
  `STAFF###` search and recorded Not Marked matching), recorded-only summaries,
  30-day history summary/sort and date formatting.
- `tests/features/AdminStaffScreen.test.tsx` — 27 screen tests covering
  loading, error + retry, empty state + summaries, normalized cards + recorded
  attendance summaries, optimistic quick attendance with failure rollback and
  date-keyed stale failure isolation, day-attendance error banner, filter
  apply/clear (search, role, status, date, `STAFF###` and Not Marked), local
  pagination and page size, required/conditional form validation, create with
  trimmed payload + cache invalidation, create API error banner, dirty discard
  confirmation, save-pending dismissal guard, edit payload, custom-title edit
  preservation, edit from details + discard, Profile/Attendance/Documents tabs
  with history loading and error states, attendance marking from the details
  sheet with history refresh, remove confirmation + inline failure and roster-
  scoped summary refresh, Mark All Present disabled/confirmation/error/success,
  and Sub-Admin vs admin RBAC visibility and role-option parity.
- `tests/core/portalRegistry.test.ts` — updated for the admin / sub-admin
  Staff portal entry and `AdminStaff` stack screen.

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit --maxWorkers=4
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **35 suites / 496 tests**, `tsc --noEmit` clean, ESLint 0 errors /
0 warnings.
