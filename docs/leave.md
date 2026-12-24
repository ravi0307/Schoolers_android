# Leave Modules — Parent (Phase 6) and Admin (Phase 7)

Native leave management mirroring the web `/parent/leave` and `/admin/leave`
workflows. All UI uses the existing design system and shared components; no
new native dependencies were added.

**Location:** `src/features/leave/`

| File | Purpose |
|---|---|
| `types.ts` | Leave request/review contracts plus supporting reads (children, academic years, holidays) |
| `api.ts` | Endpoint wrappers: `/leave/mine`, `POST /leave`, admin `GET /leave` and approve/reject. Supporting reads (`/parents/me/children`, `/academic-years`, `/holidays`) live here until their own modules land |
| `hooks.ts` | TanStack Query keys/hooks, `useCreateLeaveRequest`, `useAdminLeaves` and `useReviewLeaveRequest` (invalidates all leave queries) |
| `utils.ts` | Formatting, child matching, date/academic-year helpers, activity, calendar maps, draft validation and admin filter/sort/count helpers |
| `screens/ParentLeaveScreen.tsx` | Parent leave dashboard, details sheet, apply sheet |
| `screens/AdminLeaveScreen.tsx` | Admin review queue, details sheet, approve/reject decision sheet |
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

## Admin leave (`leave` module — admin / sub-admin)

**Endpoints:**
- `GET /leave` (all school leave requests; optional `status` query supported by API wrapper)
- `PATCH /leave/{id}/approve` body `{remark}`
- `PATCH /leave/{id}/reject` body `{remark}`

**Behaviour:**
- Mirrors web `/admin/leave`: header **Leave Requests**, Refresh and Export
  actions, clickable summary cards (Pending / Approved / Rejected / Total
  Requests) and live filters.
- Filters: search by applicant name, role (`Teacher | Staff | Student |
  Pilot`), status (`Pending | Approved | Rejected`), from/to date bounds
  (request starts on/after From and ends on/before To, matching web) and sort
  (`Newest first | Oldest first`). Active-filter count and Clear Filters are
  shown; Apply Filters surfaces an informational notice.
- Requests split into **Pending Requests** (actionable) and **Leave History**
  (everything non-pending); each section paginates independently at 5 per page.
- Pending cards show applicant, role + status badges, request ID, period, day
  count, reason and requested timestamp with **Approve**, **Reject** and
  **View Details** actions. History cards also show reviewed by/on and the
  review remark.
- Approve/Reject opens a confirmation sheet that requires a non-empty trimmed
  remark ("Remarks are required before submitting."). Success closes the sheet,
  shows a success banner and invalidates all `leave` queries so the queue and
  any cached history refresh. API errors stay in the sheet for retry.
- Details sheet shows applicant role/status, leave type, period, day count,
  requested timestamp, reason, review metadata, attachment filename (opens via
  `resolveMediaUrl` + `Linking.openURL`) and a pending-review note.
- Loading, error + retry, empty and notice states are handled.

## Scope and deferred items

- **Attachment upload is deferred** (no document picker dependency): the apply
  sheet shows the note "Attachment upload is not available in the Android app
  yet. You can add documents from the Schoolers web portal."
- **Admin CSV export is deferred**: the Export action shows the informational
  note that CSV export is available on the Schoolers web portal.
- Parent Leave is read/create only; approve/reject lives in the admin screen.
- Supporting reads live in `leave/api.ts` and should move when
  academics/people modules ship.
- Backend RBAC and school isolation remain authoritative; tokens stay in
  Keystore.

## Tests

- `tests/features/leaveUtils.test.ts` — 20 utility tests covering formatting,
  child matching, dates, academic years, activity, calendar precedence,
  holidays, draft validation and admin filter/sort/count/remark helpers.
- `tests/features/ParentLeaveScreen.test.tsx` — 3 screen tests covering list +
  details, search/filter reset, and apply validation/submission.
- `tests/features/AdminLeaveScreen.test.tsx` — 5 screen tests covering
  summaries/details, filters/search/export notice, approve validation and
  refresh, reject error retry, and pending pagination.
- `tests/core/portalRegistry.test.ts` — updated for parent and admin Leave.

Full suite after Phase 7: **23 suites / 248 tests**, `tsc --noEmit` clean,
ESLint 0 errors/0 warnings.
