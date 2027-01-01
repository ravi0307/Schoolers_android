# Admin Broadcast Module (Phase 11)

Native admin broadcast-management module mirroring the web page
`AdminBroadcast.jsx`. All UI uses the existing design system and shared
components (`SchoolersCard`, `SchoolersDropdown`, `SchoolersDatePicker`,
`SchoolersBottomSheet`, `SchoolersConfirmationDialog`, `SchoolersButton`,
`SchoolersSearchBar`, `SchoolersPagination`, `FormBanner`, etc.); no new
native dependencies were added.

**Location:** `src/features/broadcast/`

| File | Purpose |
|---|---|
| `types.ts` | Contracts mirroring `schoolers_backend/services/communication_service` broadcast schemas, transport route list and form/filter helpers |
| `api.ts` | Endpoint wrappers: `listBroadcasts`, `createBroadcast`, `updateBroadcast`, `deleteBroadcast`, `listRoutes` |
| `hooks.ts` | TanStack Query keys (`broadcastKeys`), feed and route queries, create/update/delete mutations with `['broadcasts']` invalidation |
| `utils.ts` | Pure audience/RBAC helpers, rich-text flattening, authorship split, validation, payloads, dirty-check, filter/sort/summary helpers ported from the web page |
| `index.ts` | Stable public surface for screens, hooks, types and helpers |
| `screens/AdminBroadcastScreen.tsx` | Header, summary cards, filters, Posted/Received tabs, local pagination, broadcast cards, details sheet and create/edit/delete flows |
| `components/BroadcastViewSheet.tsx` | Details bottom sheet (sender, role, audience, message and date) |
| `components/BroadcastFormSheet.tsx` | Add / Edit form with validation, dirty tracking, discard confirmation and save-pending guards |

## Endpoints

- `GET /broadcasts` — school broadcast feed (admin / sub-admin / staff receive
  every broadcast for the school, newest first; backend scopes other roles).
- `POST /broadcasts` — create a broadcast with
  `{scope, class_id, route_id, message}` where `scope` is one of
  `school`, `class`, `route`, `pilot`; `class_id`/`route_id` are sent only for
  their matching scope and `null` otherwise; the message is trimmed.
- `PATCH /broadcasts/{broadcast_id}` — update a broadcast; admins/sub-admins
  send only `{message}` (the audience is fixed on edit, matching the web form).
- `DELETE /broadcasts/{broadcast_id}` — delete a broadcast (`204`).
- `GET /routes` — route options for the `route` audience picker, enabled only
  when the signed-in role's allowed audiences include `route`
  (`admin`, `subadmin`, `staff`). Route/class lookup failures never block the
  broadcast feed.

The feed uses cache key `['broadcasts', 'feed']`, routes use
`['transport', 'routes']`, and create/update/delete mutations invalidate
`['broadcasts']`. Backend RBAC and school isolation remain authoritative;
tokens stay in Keystore.

## RBAC parity

- Allowed audiences mirror the backend `ALLOWED_BROADCAST_SCOPES`: admin /
  sub-admin / staff — `school`, `class`, `route`, `pilot`; teacher — `school`,
  `class`; pilot — `school`, `route`; unknown roles fall back to `school`.
- Authorship follows web `broadcastAuthor.js`: compare `sender_user_id` to the
  signed-in user first, then fall back to the sender display label for legacy
  rows written before authorship was recorded.
- `canManageBroadcast`: admin and sub-admin can edit/delete any school
  broadcast; staff can edit/delete only their own; other roles see no
  management actions. The backend enforces the same rules.

## Admin Broadcast screen (`AdminBroadcastScreen`)

**Behaviour:**
- Header **Broadcast** with subtitle and **New Broadcast** action.
- Four summary cards: Total Broadcasts, Sent (posted by you), Received (from
  other users) and Recent (created in the last 7 days).
- Filters card: search (sender, role, plain-text message or class name),
  Audience, Direction (`all` / `posted` / `received`), From/To date pickers,
  Sort By (newest / oldest), **Apply Filters** and **Clear**. Draft filter
  values apply only after **Apply Filters**; an invalid range shows
  `From date must be on or before To date.` and does not apply.
- Applying `direction=received` activates the Received tab and disables the
  Posted tab; applying `direction=posted` does the reverse. Filters also reset
  local pagination to page 1. The `Filters applied` label appears while
  applied filters differ from defaults.
- Posted / Received tabs show filtered counts, and local pagination shows 10
  broadcasts per page with a range label (`Showing X–Y of N broadcasts · Page
  P of T`).
- Broadcast cards show sender, role badge, `Posted` badge for own rows, the
  first line as title, flattened plain-text preview, audience label
  (`Entire school`, `Class: <name>`, `Route: <name>` / `#id`, `Pilots`), date,
  RBAC-gated **Edit** / **Delete** and **View Details**.
- Loading (`Loading broadcasts...`), error + retry (`Could not load
  broadcasts` / `Retry broadcasts`), empty (`No broadcasts to display yet.`)
  and filtered-empty (`No broadcasts match the selected filters.`) states are
  handled.
- Success notices appear on the main screen: `Broadcast sent`,
  `Broadcast updated`, `Broadcast deleted`.
- **Delete** opens a confirmation dialog (`Delete this broadcast?` /
  `This will remove the broadcast from the school feed.`) with inline error
  display; success closes the dialog and shows the deleted notice.

## Details sheet (`BroadcastViewSheet`)

Opened from **View Details** with the broadcast date as subtitle, sender name
and role badge, audience label, and the message rendered as flattened
plain-text (legacy rich-text HTML from the web editor is converted with
`richTextToPlainText`). **Close** dismisses the sheet.

## Add / Edit form (`BroadcastFormSheet`)

**Fields:** Audience (required on create; role-scoped options), Class /
Section (required when Audience is `class`, options from `GET /classes`),
Route (required when Audience is `route`, options from `GET /routes`) and a
plain multiline Message (required). Edit mode hides the audience selector and
edits only the message, prefilled by flattening the stored message to plain
text.

**Validation (`validateBroadcastDraft`)** mirrors the web messages:
- `Enter a message`
- `Select a class`
- `Select a route`

**Payloads:** create sends
`{scope, class_id, route_id, message}` with trimmed message and `null` for
non-matching target ids; edit sends only `{message}` (trimmed).

**Dismissal guards:**
- Cancel / Close / backdrop / Android Back on a dirty form opens
  `Discard unsaved changes?` (`Your changes to this broadcast will be lost.`)
  via `SchoolersConfirmationDialog`.
- Dismissal and duplicate saves are blocked while a save mutation is pending.

**Errors and notices:** API failures render in an inline error `FormBanner`
(`admin-broadcast-form-error`) and keep the form open.

## Scope and deferred items

- Broadcast attachments (list/view/upload/delete) are deferred — the Android
  editor is plain multiline text rather than the web rich-text editor, so
  legacy HTML is flattened for previews, details and edit drafts.
- The teacher Broadcasts module ships in Phase 16
  (`src/features/broadcast/screens/TeacherBroadcastsScreen.tsx`,
  `teacherUtils.ts`); the pilot broadcast page remains `planned`. Phase 11
  covers the admin / sub-admin Broadcast module.
- Fees, routes and other role portal modules remain `planned` for later
  phases.

## Key testIDs

`admin-broadcast-{screen,loading,error,empty,add,notice,summary-total,summary-sent,summary-received,summary-recent,filters,search,audience-filter,direction-filter,from-filter,to-filter,sort-filter,filter-error,apply-filters,clear-filters,feed,tab-posted,tab-received,filters-applied,card-<id>,edit-<id>,delete-<id>,view-<id>,range,pagination,details-sheet,details-close,details-audience,details-message,form-sheet,form-audience,form-class,form-route,form-message,form-save,form-cancel,form-error,discard-dialog,delete-dialog,delete-error}`.

(Backdrop/Close on the sheet use accessibility label `Close`.)

## Tests

- `tests/features/broadcastUtils.test.ts` — 16 utility tests covering
  role-scoped audiences and labels, rich-text flattening/preview/date
  formatting, authorship split and RBAC management, search/audience/date
  filters and sorting, date-range validation, recent-count window, draft
  conversion, dirty detection, validation messages and trimmed create/update
  payloads.
- `tests/features/AdminBroadcastScreen.test.tsx` — 16 screen tests covering
  loading, error + retry, empty state + summaries, cards + summaries + tabs +
  details, date-range validation + filter apply/clear + direction/tab rules,
  local pagination, required/audience form validation, create payloads for
  school/class/route + cache invalidation, create API error banner, dirty
  discard confirmation, save-pending dismissal guard, edit plain-text prefilling
  and PATCH payload, delete confirmation + inline failure + success, non-blocking
  class/route lookup failures, and Sub-Admin parity.
- `tests/core/portalRegistry.test.ts` — updated for the admin / sub-admin
  Broadcast portal entry and `AdminBroadcast` stack screen.

## Verification

```bash
npx tsc --noEmit --skipLibCheck
npx eslint . --max-warnings 0
npx jest --no-coverage --forceExit --maxWorkers=4
```

Jest exits with open handles from React Query timers, so `--forceExit` is used.

Full suite: **37 suites / 522 tests**, `tsc --noEmit` clean, ESLint 0 errors /
0 warnings.
