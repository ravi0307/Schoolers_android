# Phase 4 Portal Modules

Implemented in Phase 4: portal drawer navigation + My Profile (all roles) +
Parent Announcements + Parent & Teacher Notifications.

> **Phase 5 update:** Attendance is now implemented for parent, teacher and
> admin/sub-admin and appears in the drawer for those roles. See
> `docs/attendance.md` for the full module documentation; the Phase 4 notes
> below remain accurate for the modules they cover.
>
> **Phase 6 update:** Parent Leave is now implemented (`ParentLeave` screen)
> and appears in the parent drawer. See `docs/leave.md`.
>
> **Phase 7 update:** Admin Leave is now implemented (`AdminLeave` screen) and
> appears in the admin/sub-admin drawer. See `docs/leave.md`.
>
> **Phase 8 update:** Timetable is now implemented for parent (`ParentTimetable`),
> teacher (`TeacherTimetable`) and admin/sub-admin (`AdminTimetable`) and appears
> in those drawers. See `docs/timetable.md`.

## Navigation & drawer

`PortalShell` renders a shared header, slide-in drawer and content area. The
drawer lists only modules from `portalRegistry.ts` whose `status ===
'implemented'` and whose feature gates are satisfied.

| Role | Drawer entries (implemented) |
|---|---|
| `parent` | Home, **Announcements**, **Notifications**, **Attendance** (Phase 5), **Timetable** (Phase 8), **Leave** (Phase 6), **My Profile**, Sign out |
| `teacher` | Home (Dashboard), **Notifications**, **Attendance** (Phase 5), **Timetable** (Phase 8), **My Profile**, Sign out |
| `staff` | Home (Broadcast), **My Profile**, Sign out |
| `admin` / `subadmin` | Home (Dashboard), **Attendance** (Phase 5, staff), **Timetable** (Phase 8), **Leave** (Phase 7, review), **My Profile**, Sign out |
| `pilot` | Home (Vehicle Status), **My Profile**, Sign out |
| `master` / `submaster` | Home (Schools), **My Profile**, Sign out |

Active module is highlighted in the drawer and the header title reflects the
current screen. Pressing the home entry (e.g. "Home", "Dashboard", "Schools")
navigates back to `PortalHome`.

## My Profile (`Profile` screen — all roles)

**File:** `src/features/profile/screens/ProfileScreen.tsx`

**Cards rendered by role:**

| Card | Parent | Teacher | Staff | Admin / Sub Admin | Master / Sub Master |
|---|---|---|---|---|---|
| ProfileSummaryCard | ✅ | ✅ | ✅ | ✅ | ✅ |
| PersonalInformationCard | ✅ | ✅ | ✅ | ✅ | ✅ |
| ContactInformationCard | ✅ | ✅ | ✅ | ✅ | ✅ |
| RoleInformationCard (school, designation, person type, joined, account code) | — | ✅ | ✅ | ✅ | ✅ |
| ProfessionalInformationCard (designation, person type) | — | ✅ | ✅ | — | — |
| AdministrativeInformationCard (account code) | — | — | — | ✅ | ✅ |
| ChildrenCard (linked students) | ✅ | — | — | — | — |
| AccountSecurityCard (change password) | ✅ | ✅ | ✅ | ✅ | ✅ |

**Editable fields** come from `GET /auth/me/profile` → `editable_fields`. The
client never offers a field the server did not advertise.

- **Parent**: `full_name`, `address`, `emergency_number`
- **Teacher / Staff / Pilot**: `full_name`, `phone`, `date_of_birth`, `gender`, `marital_status`, `present_address`, `permanent_address`, `emergency_number`
- **Admin / Sub Admin / Master / Sub Master**: none (read-only)

**Edit sheets:**
- Whole-profile (`Edit Profile`) — opens `EditProfileSheet` with all editable
  fields.
- Personal / Contact (`Edit personal information` / `Edit contact
  information`) — subset sheets using `PERSONAL_FIELD_ORDER` /
  `CONTACT_FIELD_ORDER`.
- Change password — `ChangePasswordSheet` with current / new / confirm.

**Validation & payload:**
- `buildProfileUpdate` sends only changed fields; blank strings become `null`.
- Empty payload triggers a client-side "No changes" guard; the server would
  return 400 "No profile changes were submitted."
- Full name is required (non-empty after trim); blank full name → "Full name
  cannot be empty."
- Change password: current required, new 8–72 chars, new ≠ current, confirm
  must match. Server returns `{message}` on success; wrong current → 401
  "Current password is incorrect".

**Unsaved changes guard:** Closing an edit sheet with dirty fields shows an
inline footer ("You have unsaved changes. / Keep editing / Discard changes")
instead of the normal Cancel / Save actions. The form is reset on open.

**Notices:** Success/error banners use the shared `FormBanner` component
(`src/shared/components/FormBanner.tsx`). Profile update → `retryMe()` to
refresh identity; password change → no session refresh (user signs in with new
password).

**Deferred:**
- Avatar upload (`ProfilePhotoDrawer` from web).
- Documents card (web has `DocumentsCard`).
- Notification preferences card (`NotificationPreferencesCard`).
- Teacher class/subject assignment display (backend returns
  `teacher_class_assignments` / `teacher_subject_assignments` on
  `/auth/me/profile`; not yet surfaced in the Android cards).

**Tests:** `tests/features/ProfileScreen.test.tsx` (10 tests: parent/teacher/admin rendering, load error/retry, edit success/error, empty full name, discard guard, change password validation, server error on wrong current password).

## Parent Announcements (`Announcements` screen — parent only)

**File:** `src/features/announcements/screens/ParentAnnouncementsScreen.tsx`

**Endpoints:**
- `GET /parent/announcements` — list with `search`, `category`, `priority`,
  `read_status`, `sort` (`newest|oldest`), `page`, `page_size=10`.
- `GET /parent/announcements/{id}` — detail.
- `POST /parent/announcements/{id}/acknowledge` — acknowledge (no body).

**UI:**
- Search bar (`SchoolersSearchBar`): commits on submit/clear, not per
  keystroke.
- Filter sheet (`SchoolersFilterSheet`): sections Category (6 values),
  Priority (3), Status (Action needed / Acknowledged → `read_status:
  unread|read`), Sort (`newest|oldest`). Single-select per section.
- Pagination (`SchoolersPagination`): fixed `page_size=10`, clamps when
  `page > total_pages` after response.
- List cards show: plain-text preview (`plainText` strips HTML), category
  badge, priority badge, read-status badge (`Action needed` / `Acknowledged`),
  attachment indicator (paperclip icon).
- Detail sheet: title, category/priority/publisher/date, attachments list
  (name, size, type) with note "Attachment downloads are not available in the
  Android app yet.", audience label, acknowledgement state, acknowledge button
  (only when required + not yet acknowledged).
- Acknowledgement labels: "Not required" / `Acknowledged {date}` / "Required
  — use the button below".
- Published fallback: "Not yet published"; Expires fallback: "No expiry".
- Audience labels: class → `Class {class_id}`, route → `Transport route
  {route_id}`, school → `Whole school`.

**Deferred:**
- Attachment download (backend has `/api/download/{id}`; no filesystem lib in
  Phase 4).

**Tests:** `tests/features/ParentAnnouncementsScreen.test.tsx` (10 tests:
list render, empty state, search submit, filter sheet, reset button, clear
button, pagination, detail + acknowledge + list refresh, acknowledged/non-required hides button, list error + retry, acknowledge failure in detail).

## Parent Notifications (`Notifications` screen — parent)

**File:** `src/features/notifications/screens/ParentNotificationsScreen.tsx`

**Endpoints:**
- `GET /parent/notifications` — list with same filter params as announcements
  (categories: attendance, transport, academics, leave, gallery, fees, general,
  announcement, events; priority/read_status/sort/page/page_size=10).
- `GET /parent/notifications/unread-count` — `{count}`.
- `GET /parent/notifications/{id}` — detail.
- `PATCH /parent/notifications/{id}/read|unread` — toggle read.
- `PATCH /parent/notifications/read-all` — `{updated}`.

**UI:**
- Title: "Notifications".
- Subtitle: `Important updates and activity related to your child{unread ? ' ·
  {unread} unread' : ''}.`
- Unread badge on card, quick "View" / "Mark read" buttons.
- Filter sheet sections: Category (9 parent categories), Priority (3), Status
  (Unread/Read), Sort (`newest|oldest`).
- "Mark all as read" button → shows banner "Marked N notification(s) as read"
  (pluralised).
- Detail sheet (`NotificationDetailSheet`): source-context rows from
  `notificationContext` (parent has no `source_event_key`; falls back to
  `source_type`/`source_module` label), child row (`child_name`), message,
  note "Read state is per child. Sender details and attachments are not
  recorded for this notification type.", footer Close + toggle read/unread.
- Mark read/unread toggles badge and unread count; mark-all disables when
  count is 0.

**Tests:** `tests/features/ParentNotificationsScreen.test.tsx` (7 tests:
list + unread summary + actions, mark single read + refresh count, mark all
read + banner, detail sheet + child row + toggle read, filter sheet apply,
search submit + error retry, empty state).

## Teacher Notifications (`Notifications` screen — teacher)

**File:** `src/features/notifications/screens/TeacherNotificationsScreen.tsx`

**Endpoints:**
- `GET /teacher-notifications` — list with categories `attendance|marks|gallery`
  (backend callers produce only these three), priority/read_status/sort/page/page_size=10.
- `GET /teacher-notifications/unread-count` — `{count}`.
- `GET /teacher-notifications/{id}` — detail.
- `PATCH /teacher-notifications/{id}/read|unread` — toggle read.
- `PATCH /teacher-notifications/read-all` — `{updated}`.

**UI:**
- Header: "Notifications Inbox".
- Unread badge in header: `${unreadCount} unread`.
- "Mark all as read" button → banner "All notifications marked as read".
- Filter sheet: only three categories (Attendance, Marks, Gallery).
- Detail sheet: `notificationContext` parses `source_event_key` (e.g.
  `attendance:55:2026-03-15:present` → Attendance date / Status;
  `exam:12:student:88:session:3:published` → Examination / Academic session /
  Publication; `transport:4:student:delivered:2026-03-15` → Route / Outcome /
  Recorded; `leave:21:approved` → Leave request / Decision; `media:8:published`
  → Album / Status; `broadcast:3:acknowledged` → Announcement / Action; custom
  prefix → Reference). Note: "Read state is per teacher. Sender details and
  attachments are not recorded for this notification type."
- Toggle read/unread updates badge and unread count.

**Tests:** `tests/features/TeacherNotificationsScreen.test.tsx` (5 tests:
list + unread badge, detail sheet + source context + toggle read, filter
categories limited to three, mark all read + banner, empty state + retry).

## Shared components (Phase 4)

| Component | Location | Used by |
|---|---|---|
| `FormBanner` | `src/shared/components/FormBanner.tsx` | Profile edit/password, announcements, notifications |
| `InfoRow` / `InfoList` | `src/shared/components/InfoList.tsx` | Profile cards, announcement detail, notification detail |
| `NotificationCard` | `src/features/notifications/components/NotificationCard.tsx` | Parent + teacher notification lists |
| `NotificationDetailSheet<T>` | `src/features/notifications/components/NotificationDetailSheet.tsx` | Parent + teacher detail sheets (generic over record type) |
| `SchoolersSearchBar` / `SchoolersFilterSheet` / `SchoolersPagination` | Design system | All list screens |

## Cache invalidation strategy (TanStack Query)

- **Announcements**: acknowledge invalidates both detail (`parent-announcement-detail`,
  broadcastId) and list (`parent-announcements`) — list refetch ensures read
  badge updates.
- **Parent notifications**: mark read/unread/mark-all invalidates only
  `[KEY, 'list']` and `[KEY, 'unread-count']`; detail cache updated via
  `setQueryData` from PATCH response.
- **Teacher notifications**: same pattern — `list` + `unread-count`
  invalidated; detail updated via `setQueryData`.

## Test counts

| Suite | Tests |
|---|---|
| `tests/features/ProfileScreen.test.tsx` | 10 |
| `tests/features/ParentAnnouncementsScreen.test.tsx` | 10 |
| `tests/features/ParentNotificationsScreen.test.tsx` | 7 |
| `tests/features/TeacherNotificationsScreen.test.tsx` | 5 |
| `tests/features/profileValidation.test.ts` | 14 |
| `tests/features/announcementUtils.test.ts` | 6 |
| `tests/features/notificationUtils.test.ts` | 6 |
| `tests/shared/format.test.ts` | 6 |
| `tests/app.test.tsx` (new drawer navigation test) | 1 |
| **Total Phase 4 tests added** | **65** |
| **Full suite after Phase 4** | **19 suites / 200 tests** |

All tests pass with 0 act/console.error/worker warnings; `npm run typecheck`
clean; `npm run lint` 0 errors/0 warnings.