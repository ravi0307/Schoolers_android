/** Matches the web client: refresh when the access token expires within 30s. */
export const REFRESH_SKEW_MS = 30_000;

/** Decodes the JWT payload without verifying the signature. */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) {
      return null;
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const decoded = globalThis.atob(padded);
    const parsed: unknown = JSON.parse(decoded);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * True when the token is missing, undecodable, lacks a numeric `exp`, or
 * expires within the refresh skew window.
 */
export function tokenNeedsRefresh(
  token: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!token) {
    return true;
  }
  const payload = decodeJwtPayload(token);
  const exp = payload?.exp;
  if (typeof exp !== 'number' || !Number.isFinite(exp)) {
    return true;
  }
  return exp * 1000 - now <= REFRESH_SKEW_MS;
}
