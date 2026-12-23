/**
 * Feature flags mirroring the web `features/registry.js` keys. Values come
 * from the backend (`/auth/me` for teacher-safe flags, or
 * `GET /schools/{id}/features` for school admins) and are fail-closed when
 * absent.
 */
export const FEATURE_KEYS = [
  'route_enabled',
  'website_enabled',
  'library_enabled',
  'fees_enabled',
  'salary_enabled',
  'examinations_enabled',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export type FeatureFlags = Partial<Record<FeatureKey, boolean>>;

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  route_enabled: 'Route',
  website_enabled: 'School Website',
  library_enabled: 'Library Management',
  fees_enabled: 'Fee Management',
  salary_enabled: 'Salary Management',
  examinations_enabled: 'Examinations',
};

export function isFeatureEnabled(
  features: FeatureFlags | null | undefined,
  key: FeatureKey,
): boolean {
  return features?.[key] === true;
}

/** Keeps only known feature keys with boolean values from an API payload. */
export function sanitizeFeatureFlags(raw: unknown): FeatureFlags | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const result: FeatureFlags = {};
  let found = false;
  FEATURE_KEYS.forEach(key => {
    if (typeof record[key] === 'boolean') {
      result[key] = record[key] as boolean;
      found = true;
    }
  });
  return found ? result : null;
}
