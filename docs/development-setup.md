# Development Setup

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | >= 22.11 (tested on 22.23.4) | Required by React Native 0.89 |
| npm | 11.x | Bundled with Node |
| JDK | 17 or 21 | Required to run the Android Gradle build |
| Android SDK | API 37 platform + build-tools 37.0.0 + NDK 28.2.13676358 | Versions are pinned in `android/build.gradle` |
| Android Studio / emulator or device | Android 10 (API 29) to Android 16 (API 36+) | `minSdkVersion = 24`, `targetSdkVersion = 37` |

> This machine currently has **no JDK and no Android SDK** installed, so APK/AAB
> builds cannot run here until those are installed and `ANDROID_HOME`
> (or `android/local.properties` `sdk.dir`) is configured. JavaScript/TypeScript
> development, linting and Jest tests do not need them.

## Install dependencies

```bash
npm install
```

## Configure environment

```bash
cp .env.example .env
```

Edit `.env` for your environment. Never commit `.env`. For the Android
emulator, the host machine's `localhost:8000` gateway is reachable at
`http://10.0.2.2:8000/api/v1`.

## Run in development

```bash
npm start            # start Metro
npm run android      # build & install debug app on emulator/device
```

## Checks

```bash
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm test             # jest
npx jest tests/app.test.tsx   # run a single suite
```

At the end of Phase 3 all three pass: TypeScript clean, ESLint 0 errors /
0 warnings, Jest **11 suites / 136 tests**.

`npm run lint` uses `@react-native` plus two project overrides in
`.eslintrc.js`: `react-native/no-inline-styles` is off because colors and
sizes are composed from theme tokens at runtime, and `no-void` is off because
`void promise()` is used as the explicit marker for intentional
fire-and-forget calls (e.g. form submit handlers).

The `◇ injected env (0)` line printed by `react-native-dotenv`'s Babel plugin
during Jest runs is harmless.

## Testing

Jest uses `@react-native/jest-preset` with `tests/setup.ts` as a setup file
and config in `jest.config.js` (`@/` → `src/`, `@env` →
`tests/__mocks__/env.ts`).

### What is covered

| Suite | Focus |
|---|---|
| `tests/security/token.test.ts` | JWT payload decoding, 30s refresh-skew boundary, malformed tokens |
| `tests/core/secureStorage.test.ts` | Keystore persistence, read/clear, corrupt-entry cleanup, write failure |
| `tests/core/apiClient.test.ts` | Bearer attachment, proactive refresh, single-flight queue, reactive 401 retry once, refresh failure/session expiry, stale-session refresh/retry isolation, auth-free paths, `apiErrorMessage`, `resolveMediaUrl` |
| `tests/core/authStore.test.ts` | Bootstrap (no tokens / cached / tokens-only / partial), sign-in, role validation, `/auth/me` failure handling, cache contents, sign-out, session expiry |
| `tests/core/portalRegistry.test.ts` | 8 roles, feature sanitisation + fail-closed, portal mapping, status/role/feature gates |
| `tests/features/authenticationValidation.test.ts` | Login/reset Zod schemas, messages, OTP sanitizer |
| `tests/features/LoginScreen.test.tsx` | Validation, trimmed username sign-in, API error banner, forgot link, password toggle |
| `tests/features/ForgotPasswordScreen.test.tsx` | Identifier → OTP → success flow, privacy-preserving failures, OTP sanitization, resend, back navigation |
| `tests/design-system/components.test.tsx` | All 18 `Schoolers*` components (46 tests) |
| `tests/app.test.tsx` | End-to-end: login → portal, Keystore/cache checks, forgot navigation, drawer + home sign-out, pilot cold start, `/auth/me` failure + retry |
| `tests/env.test.ts` | Env parsing and HTTPS production guard helper |

### Test environment notes

- `tests/setup.ts` mocks:
  - `react-native-safe-area-context` with zero insets and passthrough wrappers.
  - `@react-native-async-storage/async-storage` with the package's in-memory
    Jest mock.
  - `react-native-keychain` with an in-memory Keystore double (records
    service, username, password and storage type) inspected through
    `tests/helpers/testUtils.ts` (`getKeychainEntries`, `resetKeychainMock`).
  - `lucide-react-native` (ESM-only icons) with a lightweight `Proxy` icon
    placeholder so tests do not parse icon bundles.
- `tests/helpers/testUtils.ts` also provides `makeJwt(expiresInSeconds)` and
  `resetAuthTestState()` (resets API client, session module, Keychain double,
  AsyncStorage and the Zustand auth store).
- Backend calls are isolated: UI/store tests spy on `authApi`
  (`jest.spyOn(authApi, 'login')`, etc.) and `apiClient.test.ts` installs a
  mock Axios adapter — no network or running backend is required.
- **RNTL 14 is async**: `await render(...)`, `await rerender(...)`,
  `await unmount()` and `await fireEvent.press/changeText(...)`. Cleanup runs
  automatically after each test.
- Modal components use `accessibilityViewIsModal`, so sibling backdrops are
  hidden from accessibility queries; tests target them with
  `{includeHiddenElements: true}` when needed.

## Android builds

```bash
npm run android:debug     # android/app/build/outputs/apk/debug/app-debug.apk
npm run android:release   # android/app/build/outputs/apk/release/app-release.apk
npm run android:bundle    # android/app/build/outputs/bundle/release/app-release.aab
```

### Release signing

Release signing credentials are read from Gradle properties
(`~/.gradle/gradle.properties`) or environment variables — never from Git:

```properties
SCHOOLERS_UPLOAD_STORE_FILE=/absolute/path/to/upload-keystore.jks
SCHOOLERS_UPLOAD_STORE_PASSWORD=...
SCHOOLERS_UPLOAD_KEY_ALIAS=...
SCHOOLERS_UPLOAD_KEY_PASSWORD=...
```

If no upload keystore is configured, the release task produces an unsigned
artifact. Do not distribute debug-signed builds. Production builds must use an
HTTPS `API_BASE_URL`; the app refuses to start with a non-HTTPS production URL.
