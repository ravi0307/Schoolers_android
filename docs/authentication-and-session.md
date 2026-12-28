# Authentication and Session

Phase 3 implements the real Schoolers authentication flow against the FastAPI
backend. Contracts are taken from
`schoolers_backend/services/auth_service/router.py` and `schemas.py`; no
invented endpoints or fields are used.

## Backend contracts used

| Endpoint | Auth | Request | Response / use |
|---|---|---|---|
| `POST /auth/login` | Public | `{username, password}` | `access_token`, `refresh_token`, `token_type`, `role`, `school_id`, `user_id`, `linked_person_id` (+ optional profile fields if present) |
| `POST /auth/refresh` | Refresh token in body | `{refresh_token}` | `{access_token}` — called with bare `axios`, never through the auth interceptors |
| `GET /auth/me` | Bearer | — | `user_id`, `role`, `school_id`, `linked_person_id`, `school_name`, `school_logo_url`, `username`, `email`, `display_name`, `features`, `marking_system` |
| `POST /auth/forgot-password` | Auth-free | `{identifier}` | Uniform response for every identifier; the OTP is emailed and never returned |
| `POST /auth/forgot-password/reset` | Auth-free | `{identifier, otp, new_password}` | `{message}` |
| `POST /auth/change-password` | Bearer | `{current_password, new_password}` | `{message}` — wrapper exists in `authApi`; UI arrives with the profile/settings phase |

Login, refresh and both forgot-password paths are excluded from bearer
attachment and 401 refresh (`AUTH_FREE_PATHS` in `src/core/api/client.ts`).

## Roles

The backend defines exactly eight roles (there is **no** `student` role):

| Role | Label | Portal | Portal home title |
|---|---|---|---|
| `parent` | Parent | `parent` | Home |
| `teacher` | Teacher | `teacher` | Dashboard |
| `staff` | Staff | `staff` | Broadcast |
| `admin` | School Admin | `admin` | Dashboard |
| `subadmin` | Sub Admin | `admin` | Dashboard |
| `pilot` | Pilot | `pilot` | Vehicle Status |
| `master` | Master Admin | `master` | Schools |
| `submaster` | Sub-Master | `master` | Schools |

The login response `role` is validated by `isUserRole()` before any token or
cache write; an unknown role rejects sign-in with an error instead of opening
an unguarded portal. Navigation visibility mirrors the web role matrix; the
backend still enforces every permission and school scope on each request.

## Token storage (Android Keystore)

- `src/core/storage/secureStorage.ts` stores the token pair with
  `react-native-keychain`:
  - service `com.schoolers.app.session`
  - username `'session'`
  - password `JSON.stringify({accessToken, refreshToken})`
  - options `{accessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY, storage: AES_GCM_NO_AUTH}`
    (`WHEN_UNLOCKED_THIS_DEVICE_ONLY` is the iOS accessibility flag; Android
    uses Keystore AES-GCM without a biometric prompt on every API call).
- `src/core/auth/session.ts` keeps an in-memory copy for request interceptors
  and hydrates it once from Keystore on startup (`hydrateSession`).
- Corrupt or incomplete Keychain entries are cleared and treated as signed
  out. If the platform refuses a write, `saveTokens` throws instead of
  continuing with an unpersisted session.
- Tokens are **never** written to AsyncStorage, logs, analytics or source.
- A rotated access token is persisted while keeping the existing refresh
  token; if the session was cleared while a refresh was in flight, the write
  is discarded.

## Non-sensitive identity cache

- `src/core/storage/cacheStorage.ts` stores `AuthUser` under AsyncStorage key
  `schoolers.session.user.v1`: user id, role, school id, linked person id,
  username, email, display name, school name/logo URL, teacher-safe features
  and marking system.
- Every value read back is validated with `isAuthUser()` before use.
- The cache lets the portal render instantly on cold start and keep showing
  the last known identity when `GET /auth/me` is temporarily unreachable.
- Sign-out and session expiry remove both the Keystore entries and this cache.

## API client behaviour

- `apiClient` (`src/core/api/client.ts`) is the single Axios instance using
  `env.apiBaseUrl` and `env.apiTimeoutMs`.
- **Request interceptor** — for authenticated paths, attaches
  `Authorization: Bearer <accessToken>`. If a refresh token exists and the
  access token is missing/undecodable/expiring within 30 seconds
  (`REFRESH_SKEW_MS = 30_000`, matching the web client), it refreshes before
  sending.
- **Single-flight refresh** — concurrent callers within the same session
  share one in-flight `refreshAccessToken()` promise. Token rotation
  (`updateAccessToken`) writes the new access token to Keystore and memory.
  Session versioning serialises Keystore writes so a refresh started before a
  new login (or sign-out) cannot install a stale token or clear the
  replacement session.
- **Reactive 401** — a non-auth-free request that returns 401 is retried once
  (`_retry` flag) with a refreshed token only while its originating session
  is still active. A second 401, or a 401 that arrives after a session swap,
  is not retried under the replacement account.
- **Refresh failure** — for the active session, clears Keystore tokens and
  emits the session-expired event; `AuthProvider` clears the TanStack Query
  cache and the auth store sets `status: 'unauthenticated'`, so
  `RootNavigator` returns to Login. A stale-session refresh failure leaves a
  newer session untouched.
- `apiErrorMessage()` flattens FastAPI 422 `detail` arrays, returns string
  `detail` messages, and maps timeouts/network failures to friendly text.
- `resolveMediaUrl()` resolves backend upload/media paths against the API
  origin; absolute/data URLs pass through unchanged.

## Session lifecycle

`src/core/auth/authStore.ts` (Zustand) + `src/app/providers/AuthProvider.tsx`:

| Status | Meaning | UI |
|---|---|---|
| `bootstrapping` | Reading Keystore and restoring the session | `SplashScreen` ("Preparing your portal…") |
| `unauthenticated` | No valid stored session | `AuthStack` (Login → Forgot Password) |
| `authenticated` | Keystore tokens + identity available | Role portal (`PortalNavigator`) |

**Bootstrap** (`bootstrap()` is single-flight):

1. No tokens in Keystore → `unauthenticated`.
2. Tokens + valid cached identity → `authenticated` immediately with
   `meStatus: 'loading'`, then `GET /auth/me` merges school branding, display
   name, email, features and marking system into the session.
3. Tokens without a cached identity → `GET /auth/me` rebuilds identity; if that
   fails, the partial session is cleared and the app returns to Login.
4. `GET /auth/me` failing on a cached session does **not** sign out. The store
   keeps the cached user and sets `meStatus: 'error'`; the portal shows the
   "Couldn't refresh your account details" card with a **Try Again** action
   (`retryMe`).

**Sign in** — `LoginScreen`: React Hook Form + Zod (`LOGIN_REQUIRED_MESSAGE`
for blank username/password), trims the username, calls `signIn`; on success
the tokens are saved to Keystore and the role portal opens; `/auth/me` is
triggered without blocking navigation. API errors (e.g. invalid credentials)
appear in `login-error-banner`. Editing a field clears the stale banner.
Passwords can be shown/hidden.

**Sign out** — `AuthStore.signOut()` clears Keystore tokens and the cached
identity, resets auth state and `AuthProvider` clears the TanStack Query
client. It is available from the portal home button and the navigation
drawer. There is no backend logout endpoint; like the web client, sign-out
clears local session data only.

**Session expiry** — an unrecoverable refresh failure clears tokens/cache and
returns to Login with the same cleanup path (`applySessionExpired`).

## Forgot / reset password

`ForgotPasswordScreen` mirrors the web `Login.jsx` recovery flow:

1. **Identifier step** — username or email (Zod: `IDENTIFIER_REQUIRED_MESSAGE`),
   calls `POST /auth/forgot-password`. Whether the request succeeds or fails,
   the UI advances to the OTP step with a non-enumerating message
   (`'An OTP has been sent to the email on file. Enter it below to set a new password.'`
   on success, a generic "if an account exists…" message on failure).
2. **OTP + new password step** — OTP input is sanitized to digits only, max 6
   (`sanitizeOtp`), validated as 6 digits (`OTP_MESSAGE`); password 8–72
   characters (`PASSWORD_LENGTH_MESSAGE`) and confirmation match
   (`PASSWORDS_MISMATCH_MESSAGE`). **Resend OTP** repeats step 1 with uniform
   messaging. Errors from the reset call appear in `forgot-error-banner`.
   API calls carry an operation counter so stale responses from an earlier
   step are ignored.
3. **Success step** — "Password Updated" and a **Back to Sign In** action
   (`navigation.goBack()`). Resetting a password never creates a session; the
   user signs in with the new password.

## Feature flags and module gating

- Feature keys mirror the web registry: `route_enabled`, `website_enabled`,
  `library_enabled`, `fees_enabled`, `salary_enabled`,
  `examinations_enabled`.
- `GET /auth/me` returns only the teacher-safe subset (`examinations_enabled`
  for teachers) plus `marking_system`; `sanitizeFeatureFlags` keeps only known
  boolean keys. The full admin feature set comes from
  `GET /schools/{id}/features` in a later phase.
- `isFeatureEnabled` is fail-closed (`=== true`); missing flags disable gated
  modules.
- `portalRegistry.ts` lists every web role module as `status: 'planned'`.
  `isModuleAvailable` requires `status === 'implemented'`, role not excluded,
  and every feature gate satisfied (array gates are any-of, e.g. Accounts
  needs `fees_enabled` or `salary_enabled`).
- Only modules that pass are rendered in the drawer. In Phase 3 no module
  screen exists yet, so the drawer shows Home and Sign out only — no
  placeholder or dead links.

## Security checklist

- [x] Tokens only in Keystore-backed storage; AsyncStorage holds identity only.
- [x] No hardcoded credentials, tokens or secrets in source/tests.
- [x] Production build refuses non-HTTPS `API_BASE_URL`
      (`assertSecureProductionConfig` + `isSecureApiUrl`).
- [x] Unsupported roles rejected before persisting tokens.
- [x] Auth-free endpoints never receive bearer tokens or trigger refresh.
- [x] Refresh failure always clears local session state.
- [x] Forgot-password responses do not reveal whether an account exists.
- [x] Backend RBAC and school isolation remain authoritative.
