# Android Architecture

## Technology

- **React Native 0.89.1** (bare React Native CLI) with **TypeScript**
- **React Navigation** 7 (native stack; custom bottom navigation component;
  drawer built on the design system — no WebView)
- **Axios** for API communication (centralized client with auth/refresh interceptors)
- **TanStack Query** for server state, caching and mutations
- **Zustand** for the session store
- **React Hook Form + Zod** for forms and validation
- **react-native-keychain** for Android Keystore-backed token storage
- **AsyncStorage** for the non-sensitive cached user identity
- **NetInfo** for connectivity awareness (installed; wired in a later phase)
- **lucide-react-native + react-native-svg** for icons
- **Jest + React Native Testing Library** for tests
- **Gradle** for Android builds (APK / AAB)

## Layers

| Layer | Responsibility |
|---|---|
| `src/app` | Bootstrap (`App.tsx`), environment configuration, providers (`AuthProvider`, `queryClient`, `ThemeProvider`), navigation (`RootNavigator`, `AuthStack`, `PortalNavigator`, `PortalShell`, `SplashScreen`, `portalRegistry`) |
| `src/core` | API client and interceptors (`api/client.ts`), auth API wrappers (`api/authApi.ts`), auth store/types/session/roles/features, JWT helpers (`security/token.ts`), Keystore token storage and identity cache (`storage/`) |
| `src/design-system` | Theme tokens ported from the Schoolers web theme, `ThemeProvider`/`useTheme`, and the shared `Schoolers*` mobile components |
| `src/features` | One folder per Schoolers module with screens, validation, hooks/queries and API wrappers. Implemented so far: `authentication`, `portal`, `profile`, `announcements`, `notifications`, `attendance`, `leave`, `timetable` |
| `src/shared` | Cross-feature helpers and small presentational components (`format.ts`, `communication.ts`, `components/FormBanner.tsx`, `components/InfoList.tsx`) |
| `src/types` | Ambient and domain types (`env.d.ts`, future backend-derived domain types) |

Directories for future modules (`src/core/notifications`, `src/core/networking`,
etc.) are created only when that work starts — no empty placeholder folders.

## Integration principles

1. The app talks only to the existing Schoolers API gateway (`/api/v1`).
   Endpoint paths and request/response contracts mirror the web frontend and
   backend schemas; no invented APIs or fields.
2. Backend RBAC and school scoping remain authoritative. Navigation visibility
   mirrors the backend role matrix but is never a security boundary.
3. Feature flags (`route_enabled`, `website_enabled`, `library_enabled`,
   `fees_enabled`, `salary_enabled`, `examinations_enabled`) mirror the web
   `features/registry.js`. `GET /auth/me` carries only the teacher-safe subset
   (`examinations_enabled` + `marking_system`); the full set for school admins
   comes from `GET /schools/{id}/features` in a later phase. Missing flag data
   fails closed.
4. Tokens are stored only in Android Keystore-backed storage; never in
   AsyncStorage, logs, or source.
5. No WebView wrapping the website.

## Authentication flow (implemented in Phase 3)

1. **Startup** — `AuthProvider` registers the session-expired listener and
   `bootstrap()` hydrates tokens from Keystore.
   - No tokens → `unauthenticated` → `AuthStack` (Login / Forgot Password).
   - Tokens + cached identity → `authenticated` immediately; `GET /auth/me`
     refreshes branding/display name in the background. A `/auth/me` failure
     keeps the cached session (`meStatus: 'error'`) and the portal offers retry.
   - Tokens without cached identity → rebuild identity from `GET /auth/me`;
     failure clears the partial session.
   - While hydrating, `RootNavigator` shows the splash screen.
2. **Login** — `POST /auth/login` with username (or linked email) + password.
   The response tokens are persisted to Keystore; the validated role and
   identity summary are cached in AsyncStorage (never tokens). The role's
   portal opens and `GET /auth/me` is requested immediately.
3. **Portal** — the role decides the portal definition and home title from
   `portalRegistry`; `PortalShell` renders the shared header, slide-in drawer
   and content area. Only modules marked `implemented` (with role and feature
   gates satisfied) appear in the drawer.
4. **API calls** — the Axios request interceptor attaches the Bearer token and
   pre-refreshes when the JWT `exp` is within 30 seconds
   (`REFRESH_SKEW_MS = 30_000`). A single-flight refresh queue serves
   concurrent requests; a 401 triggers one reactive refresh-and-retry. Any
   refresh failure clears Keystore tokens, clears the TanStack Query cache and
   returns the app to Login.
5. **Sign out** — clears Keystore tokens, the cached identity and TanStack
   Query state, returning to `AuthStack`.

See `docs/authentication-and-session.md` for the full contract and security
notes.

## Portal modules (Phases 4–8)

`PortalStack` exposes `PortalHome` plus the implemented role modules
(`Profile`, `Announcements`, `Notifications`, `ParentAttendance`,
`TeacherAttendance`, `AdminAttendance`, `ParentLeave`, `AdminLeave`,
`ParentTimetable`, `TeacherTimetable`, `AdminTimetable`) in
`src/app/navigation/types.ts`. The drawer
in `PortalShell` lists only registry modules whose `status` is `implemented`,
the role is allowed and any feature gate is satisfied; selecting one navigates
to its `screen`. Active state (highlighted drawer item + header title) is
derived from the current stack route, and the portal-home entry always
navigates back to `PortalHome`.

| Module | Screen | Registered for | Backend scope |
|---|---|---|---|
| My Profile | `Profile` | all 8 roles | `GET/PATCH /auth/me/profile`, `POST /auth/change-password`, `GET /parents/me/children` (parents only) |
| Announcements (parent) | `Announcements` | `parent` | `GET /parent/announcements[/{id}]`, `POST /parent/announcements/{id}/acknowledge` |
| Notifications (parent) | `Notifications` | `parent` | `GET /parent/notifications[/{id}\|/unread-count]`, `PATCH …/read\|unread`, `PATCH …/read-all` |
| Notifications (teacher) | `Notifications` | `teacher` | `GET /teacher-notifications[/{id}\|/unread-count]`, `PATCH …/read\|unread`, `PATCH …/read-all` |

Each module is a self-contained folder under `src/features/` with `types.ts`,
`api.ts` (thin wrappers over the shared Axios client — screens never call
Axios directly), `hooks.ts` (TanStack Query), `utils.ts` (pure helpers) and
screen components. See `docs/portal-modules.md` for full module behaviour and
deferred items.

## State management

- **TanStack Query** (`src/app/providers/queryClient.ts`) owns server state:
  30s `staleTime`, 5m `gcTime`, no retries on 4xx, up to 2 retries on
  network/5xx failures, cleared on sign-out and session expiry.
- **Zustand** (`src/core/auth/authStore.ts`) owns the auth session: status,
  user identity, `/auth/me` status and session actions.
- **React Hook Form + Zod** owns form state and validation in auth screens.
- Local `useState`/context covers UI-only state (theme, drawer visibility).

## Feature modules

Each module added in later phases lives under `src/features/<module>/` with
its own screens, TanStack Query hooks and API wrapper, registered in
`src/app/navigation/portalRegistry.ts` only when it works against the real
backend. `docs/feature-parity.md` tracks every web route's Android status.
