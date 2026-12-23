# Environment Configuration

Environment values are injected at build time from `.env` through
`react-native-dotenv` and exposed by `src/app/configuration/env.ts`.

Copy `.env.example` to `.env`; `.env` is git-ignored. No credentials or secrets
belong in `.env.example` or any committed file.

| Variable | Required | Description |
|---|---|---|
| `APP_ENV` | No | `development`, `staging`, or `production`. Defaults to `development` in debug builds and `production` in release builds. |
| `API_BASE_URL` | Yes (production) | Full Schoolers API gateway URL including `/api/v1`. Must be `https://` in production. |
| `API_TIMEOUT_MS` | No | HTTP request timeout in milliseconds (default `20000`). |
| `FCM_SENDER_ID` | No | Reserved for Firebase Cloud Messaging. Push is not enabled until the backend exposes device-token registration. |

## Environments

| Environment | Example `API_BASE_URL` |
|---|---|
| Development (Android emulator → host) | `http://10.0.2.2:8000/api/v1` |
| Development (physical device → LAN) | `http://<host-lan-ip>:8000/api/v1` |
| Staging | `https://<staging-gateway>/api/v1` |
| Production | `https://<production-gateway>/api/v1` |

## Safety rules enforced in code

- Production builds throw on startup unless `API_BASE_URL` is set and uses
  HTTPS (`assertSecureProductionConfig`, with the URL check exposed as
  `isSecureApiUrl` and verified by `tests/env.test.ts`). `App.tsx` calls the
  assertion at module scope so a misconfigured production build fails closed.
- The release Android manifest sets `usesCleartextTraffic=false` (RN template);
  debug builds allow cleartext for local development only.
- `env.apiBaseUrl` is normalized (trailing slash removed) and is the single
  source for the Axios `baseURL` and media URL resolution.
- Never place secrets in `src/` or `.env.example`.
