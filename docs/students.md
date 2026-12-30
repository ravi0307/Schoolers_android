# Admin Students Module (Phase 10A)

Native admin student-management module mirroring the web pages
`AdminStudents.jsx`, `StudentViewDrawer.jsx`, `StudentAddDrawer.jsx` and
`StudentEditDrawer.jsx`. All UI uses the existing design system and shared
components (`SchoolersCard`, `SchoolersDropdown`, `SchoolersDatePicker`,
`SchoolersBottomSheet`, `SchoolersConfirmationDialog`, `SchoolersButton`,
`FormBanner`, `InfoList`, etc.); no new native dependencies were added.

**Location:** `src/features/students/`

| File | Purpose |
|---|---|
| `types.ts` | Contracts mirroring `schoolers_backend/services/people_service` student schemas and web `api/people.js` wrappers |
| `api.ts` | Endpoint wrappers: `listStudentsPage`, `listAllStudents` (100-row page walker), `getStudentsSummary`, `createStudent`, `updateStudent` |
| `hooks.ts` | TanStack Query keys (`studentsKeys`) and hooks; mutations invalidate `['students']`, `['academics','students']` and `['academics','classes']` |
| `utils.ts` | Pure validation, dirty-check, payload, filter and sort helpers ported from the web validation utilities and drawers |
| `index.ts` | Stable public surface for screens, hooks, types and helpers |
| `screens/AdminStudentsScreen.tsx` | Directory with header actions, summary cards, filters, local sort/pagination, cards, details sheet and add/edit form |
| `components/StudentViewSheet.tsx` | Details bottom sheet with Overview, Parent / Guardian, Documents and Academic tabs |
| `components/StudentFormSheet.tsx` | Add / Edit form with validation, dirty tracking, discard confirmation and save-pending guards |

## Endpoints

- `GET /students?search=&class_id=&attendance_date=&page=&page_size=&include_inactive=true`
  — paginated directory read; the app walks every page in 100-row batches
  (`listAllStudents`) and always requests `include_inactive=true` so inactive
  students stay visible to the Status filter.
- `GET /students/summary?date=YYYY-MM-DD` — summary cards (date omitted when no
  attendance date filter is selected).
- `POST /students` — create a student (and optionally their parent/guardian).
- `PATCH /students/{student_id}` — update only changed fields.
- Supporting read: `GET /classes` via `useClasses` from `@/features/academics`
  for class filter and form dropdowns.

Backend RBAC (`require_role("admin")`, which also admits `subadmin`) and school
isolation remain authoritative; tokens stay in Keystore.

## Admin Students screen (`AdminStudentsScreen`)

**Behaviour:**
- Header **Student Management** with Refresh and **+ Add Student**; subtitle
  summarising the screen purpose.
- Four summary cards from `GET /students/summary`: Total Students, Active
  Students, Present Today and Absent Today. All four cards stay in the loading
  state (`–`) until the summary request settles, even if the directory loads
  first; if the summary request fails the cards fall back to the loaded
  directory count (`total` / `active` = loaded students, present/absent = `0`)
  matching the web fallbacks.
- Filters card:
  - Search (name, admission number or roll number), Class dropdown, Status
    dropdown (`All Status` / `Active` / `Inactive`), Gender dropdown, Attendance
    Date picker, Sort By (`name`, `roll_number`, `class`, `gender`, `status`),
    Order (`asc` / `desc`), plus **Apply Filters** and **Clear Filters**.
  - Search, Class and Attendance Date are applied to the server read only after
    **Apply Filters** (or search submit); Status and Gender are applied
    client-side to the loaded rows via `filterStudents`.
  - **Clear Filters** resets the draft and applied filters and returns to page
    1.
  - If the classes list request fails, an inline error banner shows
    `Could not load classes: <error>` with a **Retry classes** action; the
    header **Refresh** action also refetches classes alongside students and
    summaries.
- Local sorting (`sortStudents`) and local pagination (10 / 20 / 50 per page)
  mirror the web table: changing sort or page size resets to page 1, the page
  is clamped when data shrinks, and the range label shows
  `Showing X–Y of N students`.
- Student cards show avatar/initials, name, admission number, attendance badge
  (`Present` / `Absent` / `Not Marked`), status badge (`Active` / `Inactive`),
  Roll Number, Class, Gender, Parent / Guardian, Contact and direct **View** /
  **Edit** actions (the web row menu only duplicated View/Edit, so it is
  replaced by the two buttons; tapping a card also opens the details sheet).
- Loading, error + retry, empty ("No students yet." with Add Student action)
  and no-match ("No students match." / "No students match the current
  filters.") states are handled. An empty filtered server response (search,
  class or attendance-date filters) shows the no-match state, while "No
  students yet." is reserved for an unfiltered empty school.
- Add/Edit success shows a success banner on the main screen:
  `<name> added — Roll No: <roll>` (falls back to `generated` when the API
  omits the roll number) or `Student updated successfully`.

## Details sheet (`StudentViewSheet`)

Opened from View or a card tap (`admin-students-details-sheet`) with a summary
header (avatar, name, status badge, admission number, roll number, class),
**Edit Student** and **Close** actions and four tabs:

- **Overview** — Personal Information (name, DOB, gender, admission number,
  roll number, class, Aadhaar), Admission Information (admission number, roll
  number, class, date of admission), Contact & Address (parent/guardian,
  phone, email, emergency contact, address) and Attendance (status badge,
  marked-present flag).
- **Parent / Guardian** — parent name, phone, email, address, emergency
  number.
- **Documents** — student photograph (with **Open photo** via
  `Linking.openURL(resolveMediaUrl(...))` when present), birth certificate
  number and uploaded document links with filenames and **Open** actions.
- **Academic** — class, enrollment status and the web's "No examination
  results available." notice.

Dates render as long readable dates (`MMMM d, yyyy`) and missing values as
`Not provided`.

## Add / Edit form (`StudentFormSheet`)

**Fields:** Full name (required, trimmed, min 2 chars), Class (required,
dropdown from `GET /classes`), Date of birth (date picker, max today),
Gender, Aadhaar card number, Birth certificate number, and Parent / Guardian
section (name, phone, email, emergency number, address).

**Validation (`validateStudentDraft`)** mirrors the web utilities:
- Name required and at least 2 characters.
- Class required.
- Date of birth cannot be in the future (also rejects impossible dates).
- Parent email format (`isValidEmail`), parent phone and emergency number
  10–15 digits (`isValidPhone`).
- Aadhaar: 12 digits with optional spaces/hyphens (`isValidAadhaar`),
  normalized before submission (`normalizeAadhaar`). On edit the rule is only
  enforced when the raw input changed, so legacy stored values can be left
  untouched while unrelated fields are saved; clearing the field sends `null`.

**Create** sends all fields with empty optional values as `null` and trimmed
text. **Edit** prefills the form, disables Save until the draft actually
differs from the student (`buildStudentUpdatePayload`) and sends a PATCH with
only changed fields — so untouched `photo_url` and `documents` are preserved.
No changes to save is handled defensively with an inline notice.

**Dismissal guards:**
- Cancel closes the form directly (mirrors the web Cancel button).
- Sheet Close/backdrop/Android Back on a dirty Add form opens
  `Discard this new student?`; on a dirty Edit form opens
  `Discard unsaved changes?`, both via `SchoolersConfirmationDialog`.
- Dismissal and duplicate saves are blocked while a save mutation is pending.

**Errors and notices:** API failures render in an inline error `FormBanner`
(`admin-students-form-error`) and keep the form open. The deferred-upload
notice (`admin-students-form-upload-note`) explains that photo and document
uploads are not yet available on Android and existing uploads are preserved
when editing.

## Scope and deferred items

- **Photo and document uploads are deferred** on Android (the web
  `ImageUpload` / `DocumentUpload` controls require a native picker/upload
  dependency). The form shows an explicit info banner, existing `photo_url`
  and `documents` are preserved on edit, and the view drawer can open existing
  uploaded media/document URLs.
- **Admin Staff management is not part of Phase 10A** and remains `planned`
  for a later phase; admin Attendance already covers staff attendance.
- The web row action menu is replaced by direct View/Edit buttons since it only
  contained those two actions.
- The backend `StudentRead` response model currently omits `is_active` and
  `admission_date`; the Android types keep them optional and apply the web
  fallbacks (`is_active !== false` → Active, missing date → Not provided) so
  the UI works unchanged if the backend adds them.
- Edit PATCH compares `class_id` as a string against the draft, fixing a web
  quirk where an unchanged class could be resent.
- Local sort adds a Status option alongside the web's Name, Roll Number,
  Class and Gender sort columns.

## Key testIDs

`admin-students-{screen,loading,error,empty,refresh,add,notice,summary-total,summary-active,summary-present,summary-absent,filters,search,class-filter,status-filter,gender-filter,attendance-date-filter,sort-field,sort-direction,apply-filters,clear-filters,list,range,pagination,page-size,card-<id>,view-<id>,edit-<id>,details-sheet,details-avatar,details-close,details-edit,details-tab-<overview|parent|documents|academic>,document-photo-open,document-<index>,document-open-<index>,form-sheet,form-save,form-cancel,form-error,form-notice,form-upload-note,name-input,class-input,dob-input,gender-input,aadhaar-input,birth-certificate-input,parent-name-input,parent-phone-input,parent-email-input,parent-emergency-input,parent-address-input,discard-dialog}`.

(Backdrop/Close on the sheet use accessibility label `Close`.)

## Tests

- `tests/features/studentUtils.test.ts` — 15 utility tests covering phone,
  email, Aadhaar and future-date validation, add-form error messages,
  edit-only Aadhaar validation for legacy values, new-student dirty detection,
  create payload construction and normalization, changed-field PATCH payloads,
  optional field clearing, trimmed optional text on create/edit with untouched
  legacy spacing preserved, status/gender filtering, local sorting and label /
  tone / date / document-name formatting.
- `tests/features/AdminStudentsScreen.test.tsx` — 18 screen tests covering
  loading, error + retry, empty state + summaries, summary cards + cards +
  all four details tabs, server-side search/class filter apply + clear,
  client-side status filtering, local pagination and page-size change,
  required-field validation, create with trimmed fields + consumer cache
  invalidation, validation + API error banner in the add form, discard
  confirmation for a dirty add form, save-pending dismissal guard, edit PATCH
  with only changed fields (including legacy Aadhaar untouched), edit-from-view
  + discard confirmation, summary fallback when the summary request fails,
  summary cards remaining in the loading state until the summary settles,
  class-list error + retry and Refresh refetching classes, and filtered-empty
  vs empty-school empty-state selection.
- `tests/core/portalRegistry.test.ts` — updated for the admin / sub-admin
  Students portal entry and `AdminStudents` stack screen.

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit --maxWorkers=4
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **33 suites / 453 tests**, `tsc --noEmit` clean, ESLint 0 errors /
0 warnings.
