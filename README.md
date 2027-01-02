# Schoolers Android

Native Android application for the Schoolers school-management platform, built
with **React Native 0.89 + TypeScript**. Functionality, API contracts,
permissions and branding mirror the existing Schoolers web frontend and
FastAPI backend.

## Status

- **Phase 1** — read-only audit of the existing frontend/backend: complete.
- **Phase 2** — project setup: React Native TypeScript scaffold, project
  structure, environment configuration, Jest/ESLint/TypeScript tooling,
  release-signing configuration, baseline docs: complete.
- **Phase 3** — project foundation: design system, API layer, secure
  auth/session, role-based startup and navigation, login, forgot/reset
  password, account-overview portal home: **complete, awaiting review**.
- **Phase 4** — portal drawer navigation + My Profile (all roles) + Parent
  Announcements + Parent & Teacher Notifications: **complete, awaiting review**.
  See `docs/portal-modules.md`.
- **Phase 5** — attendance for parent, teacher and admin/sub-admin: **complete,
  awaiting review**. See `docs/attendance.md`.
- **Phase 6** — parent leave (history, details, activity, calendar and apply):
  **complete, awaiting review**. See `docs/leave.md`.
- **Phase 7** — admin leave review queue (summaries, filters, pending/history
  pagination, approve/reject with required remark, details): **complete,
  awaiting review**. See `docs/leave.md`.
- **Phase 8** — shared Timetable module for parent, teacher and admin/sub-admin
  (weekly/daily/class views, admin timetable editing with copy/clear/delete,
  academic events and holidays): **complete, awaiting review**. See
  `docs/timetable.md`.
- **Phase 9A** — admin portal academics (classes, holidays, subjects):
  **complete**. See `docs/academics.md`.
- **Phase 10A** — admin Students management (directory, filters, summaries,
  details, add/edit forms): **complete**. See `docs/students.md`.
- **Phase 10B** — admin Staff management (directory, daily staff attendance,
  summaries, filters, details, add/edit/remove forms, Sub-Admin RBAC parity):
  **complete**. See `docs/staff.md`.
- **Phase 11** — admin Broadcast (summary cards, filters with date-range
  validation, Posted/Received tabs, local pagination, details sheet and
  create/edit/delete flows): **complete**. See `docs/broadcast.md`.
- **Phase 12** — admin Notifications (read-only history sent by Master Admin,
  summary cards, search/category/read-status/date/sort filters, local
  pagination, details sheet, Mark All as Read with partial-failure message):
  **complete**. See `docs/admin-notifications.md`.
- **Phase 13** — parent Notification Preferences (channel availability
  summary, category × channel delivery matrix with mandatory In-App and
  unavailable-channel locks, discard/save/reset flows): **complete**. See
  `docs/parent-notification-preferences.md`.
- **Phase 14** — parent Communication Overview (child-scoped summary cards,
  server-filtered feed tabs/search, upcoming events, important notices,
  delivery-channel status and mark-all-read): **complete**. See
  `docs/parent-communication.md`.
- **Phase 15** — teacher Communication Overview (own-broadcast and
  notification summary cards, recent broadcasts/notifications, quick actions,
  merged 30-day activity feed; broadcast actions navigate to the native
  Teacher Broadcasts module): **complete**. See
  `docs/teacher-communication.md`.
- **Phase 16** — teacher Broadcasts management (sent/drafts/received tabs,
  summary cards, search/audience/status/sort filters, local pagination,
  details sheet and create/edit/publish/delete flows with responsibilities
  gating): **complete**. See `src/features/broadcast/` and
  `docs/broadcast.md`.
- **Phase 17** — teacher Marks & Examinations (Overview/Examinations/
  Corrections/Results & Analytics dashboard, examination/result filters,
  session mark entry with save/submit/review, correction requests and student
  result details; CSV/report-card/bulk-import flows deferred with documented
  notices): **complete**. See `docs/teacher-marks.md`.
- **Phase 18** — parent Marks & Examinations (Marks/Report Card/Exam Schedule
  tabs, filters, marks detail, report card and exam schedule sheets; PDF
  download and export deferred with documented notices): **complete**. See
  `docs/parent-marks.md`.
- **Phase 10+** — remaining role portal modules (fees, routes, …): pending.
  Every module is tracked as `planned` in `docs/feature-parity.md` until its
  native screen is implemented.

## Quick start

```bash
npm install
cp .env.example .env       # set API_BASE_URL (emulator: http://10.0.2.2:8000/api/v1)
npm start                  # Metro
npm run android            # debug build & install
```

Requires JDK 17/21 and the Android SDK (API 37, build-tools 37.0.0) for native
Android builds. See `docs/development-setup.md`.

## Scripts

| Script | Purpose |
|---|---|
| `npm start` | Start Metro |
| `npm run android` | Build & run debug app |
| `npm run typecheck` | TypeScript type check |
| `npm run lint` | ESLint |
| `npm test` | Jest tests |
| `npm run test:coverage` | Jest with coverage |
| `npm run android:debug` | Debug APK |
| `npm run android:release` | Release APK |
| `npm run android:bundle` | Release AAB |
| `npm run android:clean` | Clean Gradle build |

## Documentation

- `docs/architecture.md` — technology, layers and integration principles
- `docs/project-structure.md` — folder layout and conventions
- `docs/development-setup.md` — prerequisites, build, signing and test setup
- `docs/environment-configuration.md` — `.env` variables and environments
- `docs/authentication-and-session.md` — secure auth, token refresh, roles and feature gates
- `docs/design-system.md` — theme tokens and the shared `Schoolers*` components
- `docs/portal-modules.md` — Phase 4 portal modules (drawer navigation, My Profile, announcements, notifications)
- `docs/attendance.md` — Phase 5 attendance module (parent, teacher, admin staff)
- `docs/leave.md` — Phase 6 parent leave and Phase 7 admin leave modules
- `docs/timetable.md` — Phase 8 timetable module (parent, teacher, admin)
- `docs/academics.md` — Phase 9 admin academics setup (classes, subjects, holidays)
- `docs/students.md` — Phase 10A admin Students management
- `docs/staff.md` — Phase 10B admin Staff management
- `docs/broadcast.md` — Phase 11 admin Broadcast management
- `docs/admin-notifications.md` — Phase 12 admin Notifications management
- `docs/parent-notification-preferences.md` — Phase 13 parent Notification Preferences
- `docs/parent-communication.md` — Phase 14 parent Communication Overview
- `docs/teacher-communication.md` — Phase 15 teacher Communication Overview
- `docs/teacher-marks.md` — Phase 17 teacher Marks & Examinations
- `docs/parent-marks.md` — Phase 18 parent Marks & Examinations
- `docs/feature-parity.md` — web → Android module parity matrix

## Security rules

- Tokens live only in Android Keystore-backed storage (`react-native-keychain`);
  AsyncStorage caches identity data only, never tokens.
- No credentials or signing secrets in Git or source code.
- Production API base URL must be HTTPS; the app refuses to start otherwise.
- Backend RBAC and school-level isolation remain authoritative; navigation
  visibility and feature gates are UX only, never a security boundary.
