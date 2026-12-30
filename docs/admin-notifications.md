# Admin Notifications Module (Phase 12)

Native admin notification-history module mirroring the web page
`AdminNotifications.jsx`. All UI uses the existing design system and shared
components (`SchoolersCard`, `SchoolersDropdown`, `SchoolersDatePicker`,
`SchoolersSearchBar`, `SchoolersPagination`, `SchoolersBottomSheet`,
`FormBanner`, etc.); no new native dependencies were added.

**Location:** `src/features/notifications/`

| File | Purpose |
|---|---|
| `types.ts` | `AdminNotificationRecord` and admin filter/sort/summary/mark-all result contracts |
| `api.ts` | Endpoint wrappers: `getSchoolNotifications`, `markSchoolNotificationRead` |
| `hooks.ts` | TanStack Query keys (`ADMIN_NOTIFICATIONS_QUERY_KEY`), `useAdminNotifications`, `useMarkAdminNotificationRead`, `useMarkAllAdminNotificationsRead` (sequential, partial-failure) |
| `utils.ts` | Pure admin helpers, filter/sort/summary helpers, date-range validation, mark-all message |
| `index.ts` | Stable public surface for screens, hooks, types and helpers |
| `screens/AdminNotificationsScreen.tsx` | Header, summary cards, filters, list, local pagination, Mark All as Read |
| `components/AdminNotificationDetailsSheet.tsx` | Details bottom sheet (Message, Category, Sender, Created, Status) |

## Endpoints

- `GET /notifications/school/{school_id}` — school notification history
  (bare array response); client-side filter/sort/pagination.
- `PATCH /notifications/{id}/read` — mark one notification read; returns updated record.
- `POST /notifications/school/{id}` — Master-only; not used by this screen.

## Behavior

- Read-only for admin/sub-admin: no create/edit/delete.
- Mark All as Read loops unread IDs sequentially, counts failures without
  aborting, invalidates once (onSettled). Messages:
  `Marked N notification(s) as read` / `${updated} marked as read, ${failed} could not be updated`.
  When no unread: `No unread notifications`.
- Local pagination: 5/10/20/50, default 10.
- Filters: search (title/message), category, read status, from/to date, sort.
- Date range validation: `From date must be on or before To date.`