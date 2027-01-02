# Feature Parity Matrix (web → Android)

Source of truth in code: `src/app/navigation/portalRegistry.ts`, which mirrors
the web routes in `schoolers_frontend/src/App.jsx`. A module appears in
Android navigation only when its `status` is `implemented`, the signed-in role
is allowed and its feature gates are satisfied. Everything else below is
`planned` — no placeholder screens or dead links exist.

**Last updated:** end of Phase 18 (parent Marks & Examinations module).
Module detail: `docs/portal-modules.md` (Phase 4), `docs/attendance.md`
(Phase 5), `docs/leave.md` (Phases 6–7), `docs/timetable.md` (Phase 8),
`docs/academics.md` (Phase 9), `docs/students.md` (Phase 10A),
`docs/staff.md` (Phase 10B), `docs/broadcast.md` (Phase 11),
`docs/admin-notifications.md` (Phase 12),
`docs/parent-notification-preferences.md` (Phase 13),
`docs/parent-communication.md` (Phase 14),
`docs/teacher-communication.md` (Phase 15), teacher Broadcasts in
`src/features/broadcast/` (Phase 16), `docs/teacher-marks.md` (Phase 17),
and `docs/parent-marks.md` (Phase 18).

## Foundation status

| Capability | Web reference | Android status | Notes |
|---|---|---|---|
| Sign in (username/email + password) | `pages/Login.jsx` | Implemented | React Hook Form + Zod, API error banner, password visibility toggle |
| Forgot password / OTP / reset | `pages/Login.jsx` | Implemented | 3-step flow, resend OTP, privacy-preserving messaging, stale-response guards |
| Session restore / refresh / sign out | `context/AuthContext.jsx`, `api/client.js` | Implemented | Keystore tokens, 30s pre-refresh, single-flight refresh, 401 retry once, `/auth/me` retry banner |
| Public website | `pages/PublicWebsite.jsx` | Not planned yet | No public marketing site module in the portal registry |
| User profile / change password | `pages/UserProfile.jsx` → `pages/profile/ProfileWorkspace.jsx` | Implemented (Phase 4) | `ProfileScreen` for all roles: summary/personal/contact/role/children/security cards, edit + change-password sheets. Avatar upload and Documents card deferred |
| Notifications / push | web in-app notifications | Implemented (Phase 4, in-app) | Parent + teacher inboxes with list/search/filter/pagination, detail sheet, read toggles, mark-all. No push: backend has no FCM/device-token infrastructure |

## Role → portal mapping

| Role | Portal | Home title | Phase 3 Android home |
|---|---|---|---|
| `parent` | parent | Home | Account overview (real `/auth/me` identity) |
| `teacher` | teacher | Dashboard | Account overview + teacher-safe features/marking system |
| `staff` | staff | Broadcast | Account overview |
| `admin` | admin | Dashboard | Account overview |
| `subadmin` | admin | Dashboard | Account overview |
| `pilot` | pilot | Vehicle Status | Account overview |
| `master` | master | Schools | Account overview |
| `submaster` | master | Schools | Account overview |

`PortalHomeScreen` is deliberately role-agnostic for now: it shows only real
signed-in identity, school branding, role badge and server-provided features.
Module-specific home screens replace/extend it as modules ship. Phase 4 adds
dedicated screens for My Profile (all roles), Parent Announcements, and Parent/
Teacher Notifications. Phase 5 adds Attendance for parent (read-only calendar
and history), teacher (class-teacher marking workflow with corrections) and
admin / sub-admin (staff attendance) — all reachable from the drawer in
`PortalShell`. See `docs/attendance.md` for behaviour and deferred items
(parent PDF export is web-only; admin attendance is staff attendance only).
Phase 6 adds Parent Leave (history, details, activity, calendar and apply for
leave) for the parent portal; see `docs/leave.md` (attachment upload deferred).
Phase 7 adds Admin Leave (review queue, approve/reject with required remark,
details, filters, summaries and pending/history pagination) for admin /
sub-admin; CSV export is deferred with an informational note.
Phase 8 adds Timetable for parent (child/week KPIs, today timeline, weekly/day
views, upcoming classes and schedule updates), teacher (my timetable, daily
schedule, class timetable, workload) and admin / sub-admin (weekly editor with
copy/clear/delete, class overview, holidays and academic events); PDF download
and print are web-only notices and parent weekly attendance KPIs are deferred.
See `docs/timetable.md`.
Phase 9A adds admin academic setup for classes, subjects and holidays
(`docs/academics.md`). Phase 10A adds Admin Students management for admin /
sub-admin: directory with search/class/status/gender/attendance-date filters,
summary cards, local sort and pagination, details drawer (overview, parent,
documents, academic), and create/edit forms with discard and save-pending
guards. Photo/document uploads are deferred with an informational notice; see
`docs/students.md`. Phase 10B adds Admin Staff management for admin /
sub-admin: directory with search/role/attendance-status/date filters, recorded
attendance summary cards, local pagination, quick Present/Absent toggles,
Mark All Present, details sheet (profile, last-30-day attendance history,
documents empty state), add/edit/remove forms with validation and discard /
save-pending guards, and Sub-Admin RBAC visibility parity; see
`docs/staff.md`. Phase 11 adds Admin Broadcast management for admin /
sub-admin: role-scoped audience picker, summary cards, search/audience/
direction/date/sort filters with date-range validation, Posted/Received tabs,
local pagination (10 per page), details sheet, and create/edit/delete flows
with discard and save-pending guards; rich-text messages are flattened to
plain text and attachments are deferred; see `docs/broadcast.md`. Phase 12
adds Admin Notifications management for admin / sub-admin: read-only history
sent by Master Admin with summary cards, search/category/read-status/date/sort
filters, local pagination, details sheet and Mark All as Read; see
`docs/admin-notifications.md`. Phase 13 adds Parent Notification Preferences
for the parent portal: channel availability summary, category × channel
delivery matrix with mandatory In-App and locked unavailable channels, dirty
tracking plus save/discard/reset flows; see
`docs/parent-notification-preferences.md`. Phase 14 adds the Parent
Communication Overview dashboard for the parent portal: child-scoped summary
cards, server-filtered feed tabs/search with mark-all-read refresh, upcoming
events, important notices and delivery-channel availability cards; see
`docs/parent-communication.md`. Phase 15 adds the Teacher Communication
Overview dashboard for the teacher portal: own-broadcast and notification
summary cards, recent broadcasts and notifications, quick actions (the
Notifications action opens the native teacher inbox while Create / Sent /
Drafts navigate to the native teacher Broadcasts screen) and a merged 30-day
activity feed; see `docs/teacher-communication.md`. Phase 16 adds teacher
Broadcast management in `src/features/broadcast/` (sent/drafts/received tabs,
summary cards, filters and sorting, local pagination, details sheet and
create/edit/publish/delete flows with responsibilities gating). Phase 17 adds
teacher Marks & Examinations: the Overview/Examinations/Corrections/Results &
Analytics dashboard, examination and result filters, session mark entry with
save/submit/review, correction requests and student result details; CSV
export, report card download, import template and bulk CSV import are deferred
with documented notices; see `docs/teacher-marks.md`.

## Parent portal (home: Home)

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Vehicle Status (`vehicle-status`) | `/parent/vehicle-status` | — | planned |
| Trip History (`trips`) | `/parent/trips` | — | planned |
| Attendance (`attendance`) | `/parent/attendance` | — | implemented (Phase 5) |
| Timetable (`timetable`) | `/parent/timetable` | — | implemented (Phase 8) |
| Marks (`marks`) | `/parent/marks` | — | implemented (Phase 18) |
| Report Card (`report`) | `/parent/report` | — | planned — workflow available as a tab under Marks |
| Exam Schedule (`exams`) | `/parent/exams` | — | planned — workflow available as a tab under Marks |
| Performance (`performance`) | `/parent/performance` | — | planned |
| Leave (`leave`) | `/parent/leave` | — | implemented (Phase 6) |
| Barter (`barter`) | `/parent/barter` | — | planned |
| Gallery (`gallery`) | `/parent/gallery` | — | planned |
| Communication (`communication`) | `/parent/communication` | — | implemented (Phase 14) |
| Announcements (`announcements`) | `/parent/announcements` | — | implemented (Phase 4) |
| Notifications (`notifications`) | `/parent/notifications` | — | implemented (Phase 4) |
| Notification Preferences (`notification-preferences`) | `/parent/notification-preferences` | — | implemented (Phase 13) |

## Teacher portal (home: Dashboard)

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Workspace (`workspace`) | `/teacher/workspace` | — | planned |
| Classes (`classes`) | `/teacher/classes` | — | planned |
| Student Directory (`students`) | `/teacher/students` | — | planned |
| Attendance (`attendance`) | `/teacher/academics/attendance` | — | implemented (Phase 5) |
| Marks & Examinations (`marks`) | `/teacher/academics/marks` | — | implemented (Phase 17) |
| Timetable (`timetable`) | `/teacher/timetable` | — | implemented (Phase 8) |
| Broadcasts (`broadcasts`) | `/teacher/broadcasts` | — | implemented (Phase 16) |
| Communication (`communication`) | `/teacher/communication` | — | implemented (Phase 15) |
| Gallery (`gallery`) | `/teacher/gallery` | — | planned |
| Resources (`resources`) | `/teacher/resources` | — | planned |
| My Reports (`reports`) | `/teacher/reports` | — | planned |
| Notifications (`notifications`) | `/teacher/notifications` | — | implemented (Phase 4) |

## Staff portal (home: Broadcast)

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Gallery (`gallery`) | `/staff/gallery` | — | planned |
| Report (`report`) | `/staff/report` | — | planned |
| My Profile (`profile`) | `/staff/profile` | — | implemented (Phase 4) |

## Admin portal (home: Dashboard) — School Admin + Sub Admin

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Classes (`classes`) | `/admin/classes` | — | implemented (Phase 9A) |
| Attendance (`attendance`) | `/admin/attendance` | — | implemented (Phase 5, staff attendance) |
| Timetable (`timetable`) | `/admin/timetable` | — | implemented (Phase 8) |
| Holidays (`holidays`) | `/admin/holidays` | — | implemented (Phase 9A) |
| Subjects (`subjects`) | `/admin/subjects` | — | implemented (Phase 9A) |
| Gallery (`gallery`) | `/admin/gallery` | — | planned |
| Broadcast (`broadcast`) | `/admin/broadcast` | — | implemented (Phase 11) |
| Students (`students`) | `/admin/students` | — | implemented (Phase 10A) |
| Staff (`staff`) | `/admin/staff` | — | implemented (Phase 10B) |
| Routes (`routes`) | `/admin/routes` | `route_enabled` | planned |
| Vehicle Monitoring (`vehicle-monitoring`) | `/admin/vehicle-monitoring` | `route_enabled` | planned |
| Trip History (`trips`) | `/admin/trips` | `route_enabled` | planned |
| Leave (`leave`) | `/admin/leave` | — | implemented (Phase 7) |
| Website Builder (`build-your-site`) | `/admin/build-your-site` | `website_enabled` | planned |
| Notifications (`notifications`) | `/admin/notifications` | — | implemented (Phase 12) |
| Accounts (`accounts`) | `/admin/accounts` | `fees_enabled` **or** `salary_enabled` | planned |
| Reports (`reports`) | `/admin/reports` | — | planned |
| Support (`support`) | `/admin/support` | — | planned |
| Academic Calendar (`academic-calendar`) | `/admin/academic-calendar` | `examinations_enabled` | planned |
| Exam Settings (`exam-settings`) | `/admin/exam-settings` | `examinations_enabled` | planned |
| Examinations (`examinations`) | `/admin/examinations` | `examinations_enabled` | planned |
| Marks Entry (`marks-entry`) | `/admin/marks-entry` | `examinations_enabled` | planned |
| Promotion (`promotion`) | `/admin/promotion` | `examinations_enabled` | planned |
| Exam Results (`exam-results`) | `/admin/exam-results` | `examinations_enabled` | planned |
| My Profile (`profile`) | `/admin/profile` | — | implemented (Phase 4) |

Admin feature flags come from `GET /schools/{id}/features` (wired in the
admin phase; `/auth/me` does not carry the full admin feature set). Until then
feature-gated admin modules fail closed.

## Pilot portal (home: Vehicle Status)

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Broadcast (`broadcast`) | `/pilot/broadcast` | — | planned |
| Leave (`leave`) | `/pilot/leave` | — | planned |
| Trips (`trips`) | `/pilot/trips` | — | planned |
| Report (`report`) | `/pilot/report` | — | planned |
| My Profile (`profile`) | `/pilot/profile` | — | implemented (Phase 4) |

## Master portal (home: Schools) — Master Admin + Sub-Master

| Module | Web route | Gate | Android status |
|---|---|---|---|
| Billing (`billing`) | `/master/billing` | — | planned |
| System Health (`system-health`) | `/master/system-health` | — | planned |
| Support (`support`) | `/master/support` | — | planned |
| Accounts (`accounts`) | `/master/accounts` | excluded for `submaster` | planned |
| My Profile (`profile`) | `/master/profile` | — | implemented (Phase 4) |

## Updating parity

1. Build the module under `src/features/<module>/` against the real backend
   contracts with tests.
2. Register its screen in `PortalNavigator` and flip the module entry in
   `portalRegistry.ts` from `'planned'` to `'implemented'`.
3. Update the matching row(s) here and in any module-specific docs.
4. Feature-gated modules must still fail closed when the flag is missing or
   false; backend RBAC remains the final authority regardless of UI state.

## Constraints to keep in mind

- There is no `student` role and no backend logout endpoint.
- No push/FCM infrastructure exists on the backend yet; notifications are
  in-app only.
- Gallery, marks, etc. must be implemented as native React Native modules
  using the existing API gateway — no WebView wrapping of the web app.
