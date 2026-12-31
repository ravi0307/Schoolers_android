# Parent Communication Overview Module (Phase 14)

Native parent communication dashboard mirroring the web page
`ParentCommunicationOverview.jsx`. All UI uses the existing design system and
shared components (`SchoolersCard`, `SchoolersButton`, `SchoolersBadge`,
`SchoolersDropdown`, `SchoolersSearchBar`, `SchoolersLoader`,
`SchoolersEmptyState`, `FormBanner`, etc.); no new native dependencies were
added.

**Location:** `src/features/communication/`

| File | Purpose |
|---|---|
| `types.ts` | `CommunicationItem`, `CommunicationFeed`, `CommunicationSummary`, `UpcomingEvent`, `EventList`, `CommunicationChild`, `FeedTabKey` |
| `api.ts` | Endpoint wrappers: `getParentCommunicationFeed`, `getParentCommunicationSummary`, `getParentEvents`, `getCommunicationChildren` |
| `hooks.ts` | Query keys (`COMMUNICATION_QUERY_KEY`) and hooks for children, summary, feed, events and `useMarkAllCommunicationRead` |
| `utils.ts` | Parent query builder, feed/events/important/summary params, feed tabs, summary cards, item tone/meta helpers, date range formatter, channel card view |
| `screens/ParentCommunicationOverviewScreen.tsx` | Child dropdown, header actions, summary cards, tabbed/searchable feed, upcoming events, important notices and delivery-channel cards |

## Endpoints

- `GET /parent/communication` — server-filtered communication feed
  `{ page, page_size, total, total_pages, items }`. Supports `student_id`,
  `search`, `category`, `type`, `priority`, `important_only`, `date_from`,
  `date_to`, `read_status`, `sort`, `page` and `page_size`.
- `GET /parent/communication/summary` — selected-child summary
  `{ total_announcements, unread_notifications, important_updates, upcoming_events }`.
- `GET /parent/events` — upcoming events `{ items: [{ id, title, description,
  event_type, start_date, end_date, source }] }` where `source` is
  `academic_event` or `holiday`.
- `GET /parents/me/children` — local child picker options (same endpoint used
  by the parent attendance, leave and timetable modules).
- `PATCH /parent/notifications/read-all` — marks the selected child's
  notifications read (`student_id` optional) and returns `{ updated }`.
- `GET /parent/notification-preferences` — reused through the notifications
  module's `useParentNotificationPreferences` hook for delivery-channel
  availability.

All calls are scoped by the authenticated parent; backend RBAC and school
isolation remain authoritative.

## Behavior

- **Child selection**: the screen loads `/parents/me/children`, defaults to the
  first child and passes `student_id` to every summary, feed, events, important
  notice and mark-all request. Changing the dropdown re-scopes the dashboard.
  Queries wait for the child list so the first request is already scoped to the
  default child.
- **Header**: title, subtitle, `Preferences` action (opens the native
  Notification Preferences screen) and `Mark all as read` action.
- **Summary cards**: Total Announcements, Unread Notifications, Important
  Updates and Upcoming Events. The first three navigate to Announcements /
  Notifications; Upcoming Events is informational. Counts always describe the
  selected child and are independent of the active feed tab/search. Missing
  data renders `0`; summary load errors show a banner without hiding the cards.
- **Communication feed**: tabs `All`, `Announcements`, `Notifications` and
  `Important` map to server filters (`type=announcement`,
  `type=notification`, `important_only=true`), with `page=1&page_size=6`.
  Search is committed on submit (trimmed) and cleared with the search bar's
  clear button. Feed cards show title, category badge using the web item tone
  rules, unread badge, plain-text preview, sender/date/child/attachment meta
  and a `View details` affordance. Tapping a card navigates to the
  Notifications or Announcements module list.
- **Upcoming events**: `limit=6`, web-style date range formatting
  (`20 Mar 2026 – 22 Mar 2026`, collapsed to one date when start equals end),
  optional description and an `info` badge showing `event_type`.
- **Important notices**: `page=1&page_size=3&important_only=true`, plain-text
  preview and created-at timestamp; tapping opens the matching module list.
- **Delivery channels**: always shows `in_app`, `email`, `sms` and `push` with
  the web fallback descriptions. Status pills show `Available`, `Unavailable`
  or `Checking` (while preferences are not yet reported); a server reason
  overrides the fallback description. `Manage` opens Notification Preferences.
- **Mark all as read**: calls the read-all endpoint with the selected
  `student_id`, shows `Marked N notification(s) as read` (or the backend error),
  invalidates the communication summary and feed queries (including important
  notices) and the parent notification list/unread-count queries. Events are
  not refetched.
- **Loading / error / empty / notice states**: independent loaders, error
  banners and web-copy empty states exist for the feed, events, important
  notices, delivery channels and summary. A children-list error is shown in a
  banner while the dashboard still falls back to an unscoped query.
- **Deep links**: web passes an `openId` route state to open the selected
  announcement or notification. Existing Android list screens do not accept
  route parameters yet, so Phase 14 navigates to the module list screens;
  record-level deep linking is deferred.

## Tests

- `tests/features/parentCommunicationUtils.test.ts` — tabs, summary/channel
  definitions, parent query and endpoint param builders, item tone/meta,
  date-range formatting, item labels/target screens, channel statuses and
  summary/mark-all helpers.
- `tests/features/ParentCommunicationOverviewScreen.test.tsx` — child-list
  loading/default selection, full dashboard rendering, tab/search server
  params, child switching, mark-all refresh/error, navigation actions, section
  errors and empty/checking-channel fallbacks.
