# Teacher Communication Overview Module (Phase 15)

Native teacher communication dashboard mirroring the web page
`pages/teacher/TeacherCommunication.jsx`. All UI uses the existing design
system and shared components (`SchoolersCard`, `SchoolersButton`,
`SchoolersBadge`, `SchoolersLoader`, `SchoolersEmptyState`, `FormBanner`,
etc.); no new native dependencies were added.

**Location:** `src/features/communication/`

| File | Purpose |
|---|---|
| `screens/TeacherCommunicationOverviewScreen.tsx` | Header actions, summary cards, recent broadcasts, recent notifications, quick actions and merged recent activity |
| `utils.ts` | Teacher summary/quick-action definitions, query bag, status/audience labels, compact dates, snippets, owned-broadcast filters, activity count/merge helpers and summary-value formatting |
| `src/features/broadcast/hooks.ts` | Reused hook: `useBroadcastFeed` |
| `src/features/notifications/hooks.ts` | Reused hooks: `useTeacherNotifications`, `useTeacherUnreadCount` |

## Endpoints reused

- `GET /broadcasts` — all visible broadcasts; the screen filters the signed-in
  teacher's own rows with `isOwnBroadcast` / `splitBroadcastsByAuthor`
  (recorded `sender_user_id` first, legacy sender-name fallback), matching the
  web `utils/broadcastAuthor.js` rules.
- `GET /teacher-notifications?page=1&page_size=100&sort=newest` — newest
  notifications for the signed-in teacher and the server `total`.
- `GET /teacher-notifications/unread-count` — unread badge count.

Backend RBAC and school isolation remain authoritative; the client only reads
its own broadcasts and notification inbox.

## Behavior

- **Header**: title `Communication & Notifications`, web subtitle, and four
  actions: `Create Broadcast`, `Sent Broadcasts`, `Notifications` and `Drafts`.
  `Notifications` navigates to the existing native teacher Notifications
  screen. The three broadcast actions show an informational notice because the
  native teacher Broadcasts module is not implemented yet; the web portal
  remains the place to create or manage broadcasts.
- **Summary cards**: Total Broadcasts, Published Broadcasts, Draft Broadcasts,
  Notifications Received, Unread Notifications and Communication Activity.
  - Broadcast counts are over the teacher's own broadcasts only.
  - Notifications Received uses the server `total`; Unread Notifications uses
    the unread-count endpoint.
  - Communication Activity counts own broadcasts (`published_at` or
    `created_at`) plus notification `created_at` values inside the last 30
    days and not in the future. When the notification page has exactly 100
    rows, the note reads `In the last 30 days (may be more)` like the web page.
  - While loading, broadcast cards and activity show `—`; Notifications
    Received and Unread Notifications show `—` until their queries resolve
    successfully, and also show `—` if those queries fail without cached data.
  - Broadcast-target cards show the deferred-feature notice; notification cards
    open the teacher Notifications screen.
- **Recent Broadcasts**: the teacher's own broadcasts sorted by `created_at`
  descending, capped at five, with title (fallback `Untitled broadcast`),
  `Class #<id>` / `School-wide` audience, created date, and publication-status
  badge (`Published` → success, `Draft` → warning, unknown → neutral). Rows and
  `View All` show the deferred-feature notice rather than a dead link.
- **Recent Notifications**: the first five notifications from the newest-first
  page with category icon/tone, title, HTML-stripped message snippet
  (75-character limit), compact date (`26 Dec, 10:00 AM`), and an unread dot
  when `read_at` is empty. Rows and `View All` open the teacher Notifications
  screen.
- **Quick Actions**: Create Broadcast, Sent Broadcasts, Notifications
  (`<unread count>`) and Drafts (`<draft count>`). Notifications navigates to
  the inbox; the broadcast actions show the deferred-feature notice.
- **Recent Communication Activity**: up to four newest merged entries from the
  teacher's own broadcasts (`Draft saved` / `Broadcast published`) and
  notifications (`Notification received`), with web category tone/icon rules
  and compact timestamps. This feed shows the latest entries regardless of age
  (matching the web page); the 30-day window applies only to the Communication
  Activity count. Notification entries navigate to Notifications; broadcast
  entries show the deferred-feature notice.
- **Loading / error / empty / notice states**: independent loaders for recent
  broadcasts, recent notifications and recent activity; a single top-level
  error banner using the first available API message (broadcasts before
  notifications, then unread count), mirroring the web `ErrorBanner`; a failed
  unread-count request shows `—` instead of a confirmed zero and is included in
  the error banner. Sections whose query failed with no cached data show an
  unavailable error inside the card (instead of an empty state or zero totals)
  and their dependent summary/quick-action counts show `—`; cached data stays
  visible after a background refetch failure and other loaded sections render
  normally. Web-copy empty states (`No broadcasts yet`, `You're all caught up`,
  `No recent activity`) appear only for successful empty responses, plus a
  `FormBanner` info notice for deferred broadcast management actions.

## Deferred features

- **Teacher Broadcast management** (`/teacher/broadcast` and
  `/teacher/broadcasts` create, sent, drafts and detail flows) is not yet a
  native module. This overview is read-only for broadcasts and every broadcast
  action displays: `Broadcast management is not available on Android yet. Use
  the web portal to create or manage teacher broadcasts.`
- **Record-level deep linking** (web query params such as
  `?broadcast=<id>` and `?notification=<id>`) is deferred because the native
  Notifications list does not accept route parameters yet; navigation opens the
  teacher Notifications screen.
- **Notification list filters from summary cards** (web `?status=unread`) are
  represented by navigating to the Notifications screen; preset filter params
  are deferred with the same route-parameter limitation.

## Registration

- `src/app/navigation/portalRegistry.ts`: teacher `communication` module is
  `implemented` with screen `TeacherCommunication`.
- `src/app/navigation/types.ts`: `TeacherCommunication` stack route.
- `src/app/navigation/PortalNavigator.tsx`: teacher stack screen registered.
- `src/app/navigation/PortalShell.tsx`: drawer icon uses `Megaphone`.

## Tests

- `tests/features/teacherCommunicationUtils.test.ts` — summary/quick-action
  definitions, notification query bag, status/audience labels, compact dates,
  snippets, owned-broadcast status filters and recent ordering, category
  tone/icon mapping, 30-day activity counting, merged activity ordering,
  loading placeholder rules, activity notes and quick-action labels.
- `tests/features/TeacherCommunicationOverviewScreen.test.tsx` — loading
  placeholders/loaders, full dashboard rendering (own-broadcast filtering,
  summary counts, recent rows, quick actions, activity ordering), deferred
  broadcast-action notices, notification navigation with notice clearing,
  broadcasts/notifications error banners, empty states and the 100-row
  activity note.
- `tests/core/portalRegistry.test.ts` — teacher `communication` module is
  available and maps to `TeacherCommunication`.
