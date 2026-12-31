# Parent Notification Preferences Module (Phase 13)

Native parent notification-preferences module mirroring the web page
`ParentNotificationPreferences.jsx`. All UI uses the existing design system and
shared components (`SchoolersCard`, `SchoolersButton`, `SchoolersBadge`,
`SchoolersLoader`, `SchoolersErrorState`, `SchoolersEmptyState`, `FormBanner`,
etc.); no new native dependencies were added.

**Location:** `src/features/notifications/`

| File | Purpose |
|---|---|
| `types.ts` | `DeliveryChannel`, `ChannelAvailability`, `PreferenceEntry`, `PreferencesResponse`, `PreferenceUpdate`, `PreferencesUpdate`, `PreferenceDraft` |
| `api.ts` | Endpoint wrappers: `getParentNotificationPreferences`, `updateParentNotificationPreferences` |
| `hooks.ts` | Query key (`PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY`), `useParentNotificationPreferences`, `useUpdateParentNotificationPreferences` (updates cache on success) |
| `utils.ts` | Preference categories, draft/index/dirty/payload helpers, channel availability summary, toggle state labels |
| `screens/ParentNotificationPreferencesScreen.tsx` | Header, channel availability notice, delivery channel notes, category × channel preference matrix, save/discard/reset actions |

## Endpoints

- `GET /parent/notification-preferences` — returns
  `{ channels: Record<string, { available, reason? }>, preferences: PreferenceEntry[] }`.
  Every call is scoped by the authenticated parent; the client never sends a
  parent, child or school id.
- `PUT /parent/notification-preferences` — body
  `{ preferences: [{ category, channel, enabled }] }`; returns the updated
  preferences response. Backend RBAC and school isolation remain authoritative.

## Behavior

- Categories (web order): Attendance, Transport, Academics, Leave,
  Announcement, Gallery, Events, Fees, General.
- Channels (web order): In-App, Email, SMS, Push.
- In-App is mandatory for every category (`Always on`) and is never included
  in save payloads.
- Unavailable channels are locked off (`Unavailable`) and display the server
  reason; they are never included in save payloads.
- Optional available channels render `On` / `Off` toggles. Toggling an optional
  channel marks the form dirty and shows
  `You have unsaved changes. Use Save preferences to keep them.`
- **Discard changes** restores the draft from the server preferences and is
  disabled while clean or saving.
- **Save preferences** sends every optional available channel's current value
  (not only changed rows, matching the web payload), stores the returned
  preferences in the query cache and draft, and shows
  `Notification preferences saved`.
- **Reset to default** sets every optional available channel to `true`, sends
  the full optional available payload, and shows
  `Preferences reset to default`.
- Saving cancels any outstanding preferences GET so an older snapshot cannot
  replace the saved response, and a save response from a previous session is
  ignored so it cannot repopulate the shared cache after sign-out.
- Background preference refreshes update clean values while preserving unsaved
  edits; explicit save, discard and reset replace the draft with the new
  server baseline.
- API errors from save/reset appear in the notice banner with the backend
  message; initial load failures show a retryable error state.
- Channel notice mirrors the web copy: available channel count/names,
  unavailable channel names and the reason they stay switched off, or the
  loading/not-configured fallbacks.
- Empty `preferences` renders the matrix dashes plus
  `Preferences are not configured for this school yet.`

## Tests

- `tests/features/parentNotificationPreferencesUtils.test.ts` — channel labels
  and order, categories, draft/index/dirty/update filtering, reset defaults,
  availability summaries, unreported-channel fallback and toggle state labels.
- `tests/features/ParentNotificationPreferencesScreen.test.tsx` — loading,
  error/retry, summary and matrix rendering, dirty/discard/save payload,
  locked mandatory/unavailable toggles, reset defaults, save failure, empty
  state, stale GET cancellation, post-sign-out save isolation and unsaved-edit
  preservation across refreshes.
