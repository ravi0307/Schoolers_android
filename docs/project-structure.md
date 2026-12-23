# Project Structure

```text
schoolers_android/
├── android/                           # React Native Android Gradle project
│   ├── app/
│   ├── build.gradle
│   ├── gradle.properties
│   └── settings.gradle
├── assets/
│   ├── images/
│   ├── icons/
│   └── fonts/
├── docs/                              # Architecture, setup, auth, design system, portal modules, parity
├── src/
│   ├── app/
│   │   ├── App.tsx                    # Provider stack + RootNavigator
│   │   ├── configuration/
│   │   │   └── env.ts                 # Typed env + production HTTPS assertion
│   │   ├── navigation/
│   │   │   ├── RootNavigator.tsx      # Splash | AuthStack | PortalNavigator
│   │   │   ├── AuthStack.tsx          # Login, ForgotPassword
│   │   │   ├── PortalNavigator.tsx    # Portal stack wrapped by PortalShell
│   │   │   ├── PortalShell.tsx        # Header + drawer + sign out chrome
│   │   │   ├── SplashScreen.tsx       # Session hydration state
│   │   │   ├── portalRegistry.ts      # Role → portal, module inventory + gates
│   │   │   ├── types.ts               # Navigator param lists
│   │   │   └── index.ts
│   │   └── providers/
│   │       ├── AuthProvider.tsx       # Session context, bootstrap, expiry listener
│   │       ├── queryClient.ts         # Shared TanStack Query client
│   │       └── index.ts
│   ├── core/
│   │   ├── api/
│   │   │   ├── client.ts              # Axios instance, refresh queue, error/media helpers
│   │   │   ├── authApi.ts             # Real /auth/* endpoint wrappers
│   │   │   └── types.ts               # Backend auth request/response contracts
│   │   ├── auth/
│   │   │   ├── authStore.ts           # Zustand session store
│   │   │   ├── authTypes.ts           # AuthUser mapping / validation
│   │   │   ├── features.ts            # Feature keys + fail-closed helpers
│   │   │   ├── roles.ts               # 8 backend roles + labels
│   │   │   └── session.ts             # In-memory tokens, Keystore persistence, expiry events
│   │   ├── security/
│   │   │   └── token.ts               # JWT decode + 30s refresh skew helper
│   │   └── storage/
│   │       ├── secureStorage.ts       # react-native-keychain (Keystore) token storage
│   │       └── cacheStorage.ts        # AsyncStorage identity cache (no tokens)
│   ├── design-system/
│   │   ├── components/                # Schoolers* shared components (18) + index.ts
│   │   ├── theme/                     # ThemeProvider, useTheme, theme object
│   │   ├── tokens/                    # colors, spacing, typography, radii/shadows
│   │   └── index.ts
│   ├── features/
│   │   ├── authentication/
│   │   │   ├── components/FormBanner.tsx  # Re-export shim → @/shared/components
│   │   │   ├── screens/LoginScreen.tsx
│   │   │   ├── screens/ForgotPasswordScreen.tsx
│   │   │   └── validation.ts          # Zod schemas, messages, OTP sanitizer
│   │   ├── portal/
│   │   │   └── PortalHomeScreen.tsx   # Real /auth/me account overview home
│   │   ├── profile/                   # My Profile (all roles)
│   │   │   ├── api.ts                 # profile / change-password / children wrappers
│   │   │   ├── fields.ts              # editable-field config, labels, account codes
│   │   │   ├── validation.ts          # changed-only payload, password validation
│   │   │   ├── hooks.ts               # useMyProfile, useMyChildren, mutations
│   │   │   ├── components/
│   │   │   │   ├── ProfileCards.tsx   # summary/personal/contact/role/children/security
│   │   │   │   ├── EditProfileSheet.tsx
│   │   │   │   └── ChangePasswordSheet.tsx
│   │   │   ├── screens/ProfileScreen.tsx
│   │   │   └── index.ts
│   │   ├── announcements/             # Parent announcements
│   │   │   ├── api.ts                 # /parent/announcements wrappers
│   │   │   ├── types.ts               # ParentAnnouncement, list response, ack result
│   │   │   ├── utils.ts               # filters, audience/published/ack labels
│   │   │   ├── hooks.ts               # list/detail queries, acknowledge mutation
│   │   │   ├── screens/ParentAnnouncementsScreen.tsx
│   │   │   └── index.ts
│   │   └── notifications/             # Parent + teacher notification inboxes
│   │       ├── api.ts                 # /parent/notifications + /teacher-notifications
│   │       ├── types.ts               # record/list/count contracts
│   │       ├── utils.ts               # filters, source-context rows, mark-all text
│   │       ├── hooks.ts               # list/detail/unread queries, read mutations
│   │       ├── components/
│   │       │   ├── NotificationCard.tsx
│   │       │   └── NotificationDetailSheet.tsx
│   │       ├── screens/
│   │       │   ├── ParentNotificationsScreen.tsx
│   │       │   └── TeacherNotificationsScreen.tsx
│   │       └── index.ts
│   ├── shared/
│   │   ├── format.ts                  # date/time/bytes/plain-text/title-case helpers
│   │   ├── communication.ts           # category/priority labels, filter options, QueryParams
│   │   └── components/
│   │       ├── FormBanner.tsx         # Inline form notice (shared)
│   │       └── InfoList.tsx           # Label/value InfoRow + InfoList
│   └── types/
│       └── env.d.ts
├── tests/
│   ├── __mocks__/env.ts               # Development env for Jest
│   ├── helpers/testUtils.ts           # Keychain inspection, JWT builder, state reset
│   ├── setup.ts                       # Jest mocks (safe area, storage, keychain, icons)
│   ├── app.test.tsx                   # End-to-end app flows (login → drawer → modules)
│   ├── env.test.ts
│   ├── core/                          # apiClient, authStore, portalRegistry, secureStorage
│   ├── design-system/components.test.tsx
│   ├── features/                      # auth, profile, announcements, notifications
│   ├── shared/format.test.ts
│   └── security/token.test.ts
├── .env.example
├── .eslintignore
├── .eslintrc.js
├── .gitignore
├── .prettierrc.js
├── .watchmanconfig
├── app.json
├── babel.config.js
├── index.js
├── jest.config.js
├── metro.config.js
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

Rules:

- Only create a `src/features/<module>/` folder when that module is actually
  implemented — no empty placeholder modules. Every web module is listed as
  `planned` in `src/app/navigation/portalRegistry.ts` and
  `docs/feature-parity.md` until then.
- Path alias `@/` resolves to `src/` in TypeScript and Babel/Jest.
- `@env` resolves to `react-native-dotenv` at runtime and
  `tests/__mocks__/env.ts` in Jest.
- All Android code, config, tests and docs stay inside `schoolers_android`.
- Screens never call Axios directly for domain data; they use feature API
  wrappers and TanStack Query. Auth state is read through `useAuth()`.
