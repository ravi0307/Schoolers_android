# Phase 6 Parent Leave Module

Native parent leave management mirroring the web `/parent/leave` workflow.
All UI uses the existing design system and shared components; no new native
dependencies were added.

**Location:** `src/features/leave/`

| File | Purpose |
|---|---|
| `types.ts` | Leave request/review contracts plus supporting reads (children, academic years, holidays) |
| `api.ts` | Endpoint wrappers. Supporting reads (`/parents/me/children`, `/academic-years`, `/holidays`) live here until their own modules land |
| `hooks.ts` | TanStack Query keys/hooks and `useCreateLeaveRequest` (invalidates `leave/mine`) |
| `utils.ts` | Formatting, child matching, date/academic-year helpers, activity, calendar maps, draft validation |
| `screens/ParentLeaveScreen.tsx` | Parent leave dashboard, details sheet, apply sheet |
| `components/LeaveCalendar.tsx` | Month calendar with leave status colours and holidays |

## Parent leave (`leave` module)

**Endpoints:**
- `GET /leave/mine`
- `POST /leave`
- `GET /parents/me/children`
- `GET /academic-years`
- `GET /holidays`

**Behaviour:**
- Mirror web parity: history, details, activity, leave calendar, guidelines
  and create-only apply flow (there is no edit or withdraw transition).
- Child selection defaults to the first linked child; requests are scoped to
  the selected child (`student_id` first, legacy `requester_name` fallback only
  when the name is not shared by siblings). Leave rows must be
  `requester_type === "Student"`.
- Academic year filter combines backend academic years with derived April–March
  years touched by leave history, sorted newest first. Cross-year requests are
  prorated to the part inside the selected year.
- Filters: search by request ID or reason, status, leave type, optional date
  range (overlap), and reset. Lists paginate at 5 per page. Summary counts and
  day totals reflect the selected child and year.
- Request cards show type, request ID, day count, dates, reason and status
  badge. Opening a card shows the details sheet: student information, leave
  information, request timeline, remarks, review metadata and any existing
  attachment. Attachments open through `resolveMediaUrl` + `Linking.openURL`.
- Activity events are derived from submitted/reviewed records, newest first,
  with the review remark.
- Leave calendar shows the selected child/year requests with overlap priority
  (Approved > Pending > Rejected; Cancelled ignored) and school holidays.
- Apply form validates child, leave type, from/to dates (`to >= from`), reason
  (required, max 250) and duplicate overlapping Pending/Approved leave for the
  same child. Payload sends `requester_type: "Student"`, `requester_name`,
  `student_id`, dates, trimmed reason, leave type and `attachment_url: null`.
- Every query has loading, error + retry, and empty states.

## Scope and deferred items

- **Attachment upload is deferred** (no document picker dependency): the apply
  sheet shows the note "Attachment upload is not available in the Android app
  yet. You can add documents from the Schoolers web portal."
- Parent Leave is read/create only; approve/reject remains an admin web flow.
- Supporting reads live in `leave/api.ts` and should move when
  academics/people modules ship.
- Backend RBAC and school isolation remain authoritative; tokens stay in
  Keystore.

## Tests

- `tests/features/leaveUtils.test.ts` — 16 utility tests covering formatting,
  child matching, dates, academic years, activity, calendar precedence,
  holidays and draft validation.
- `tests/features/ParentLeaveScreen.test.tsx` — 3 screen tests covering list +
  details, search/filter reset, and apply validation/submission.
- `tests/core/portalRegistry.test.ts` — updated for the parent Leave module.

Full suite after Phase 6: **22 suites / 239 tests**, `tsc --noEmit` clean,
ESLint 0 errors/0 warnings.
