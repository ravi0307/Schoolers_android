import {formatDateTime} from '@/shared/format';
import type {
  BroadcastActor,
  BroadcastCreatePayload,
  BroadcastDraft,
  BroadcastDraftErrors,
  BroadcastFilters,
  BroadcastRead,
  BroadcastScope,
  BroadcastUpdatePayload,
} from './types';

export const DEFAULT_BROADCAST_PAGE_SIZE = 10;

export const ALLOWED_BROADCAST_SCOPES: Record<
  string,
  readonly BroadcastScope[]
> = {
  admin: ['school', 'class', 'route', 'pilot'],
  subadmin: ['school', 'class', 'route', 'pilot'],
  staff: ['school', 'class', 'route', 'pilot'],
  teacher: ['school', 'class'],
  pilot: ['school', 'route'],
};

export const EMPTY_BROADCAST_FILTERS: BroadcastFilters = {
  search: '',
  audience: 'all',
  direction: 'all',
  from: '',
  to: '',
  sort: 'newest',
};

export const EMPTY_BROADCAST_DRAFT: BroadcastDraft = {
  scope: 'school',
  classId: '',
  routeId: '',
  message: '',
};

export const BROADCAST_AUDIENCE_FILTER_OPTIONS = [
  {value: 'all', label: 'All audiences'},
  {value: 'school', label: 'Entire school'},
  {value: 'class', label: 'Specific class'},
  {value: 'pilot', label: 'Pilots'},
  {value: 'route', label: 'Specific route'},
];

export const BROADCAST_DIRECTION_FILTER_OPTIONS = [
  {value: 'all', label: 'All broadcasts'},
  {value: 'posted', label: 'Posted'},
  {value: 'received', label: 'Received'},
];

export const BROADCAST_SORT_OPTIONS = [
  {value: 'newest', label: 'Newest first'},
  {value: 'oldest', label: 'Oldest first'},
];

export function allowedBroadcastScopes(
  role?: string | null,
): readonly BroadcastScope[] {
  return ALLOWED_BROADCAST_SCOPES[role ?? ''] ?? ['school'];
}

export function audienceOptionLabel(scope: string): string {
  const labels: Record<string, string> = {
    school: 'Entire school',
    class: 'Specific class',
    route: 'Specific route',
    pilot: 'Pilots',
  };
  return labels[scope] || scope;
}

export function broadcastAudienceOptions(
  role?: string | null,
): Array<{value: string; label: string}> {
  return allowedBroadcastScopes(role).map(scope => ({
    value: scope,
    label: audienceOptionLabel(scope),
  }));
}

/**
 * Native equivalent of the web `richTextToPlainText` helper. The admin
 * broadcast editor is a plain multiline input, so legacy HTML messages from
 * the web editor are flattened for previews, details and edit drafts.
 */
export function richTextToPlainText(value?: string | null): string {
  return String(value ?? '')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\/\s*(?:p|div|li|h[1-6]|blockquote)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function broadcastSenderName(
  item: Pick<BroadcastRead, 'sender_name'>,
): string {
  return item.sender_name?.trim() || 'Unknown sender';
}

export function broadcastRoleName(
  item: Pick<BroadcastRead, 'role_name'>,
): string {
  return item.role_name?.trim() || 'School';
}

export function broadcastPreview(item: Pick<BroadcastRead, 'message'>): string {
  return richTextToPlainText(item.message);
}

export function broadcastTitle(item: Pick<BroadcastRead, 'message'>): string {
  return broadcastPreview(item).split(/\n/)[0] || 'Announcement';
}

export function formatBroadcastDate(value?: string | null): string {
  return formatDateTime(value) || 'Date unavailable';
}

function senderIdOf(item: Pick<BroadcastRead, 'sender_user_id'>): number | null {
  const raw = item.sender_user_id;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * True when `item` was authored by `user`, mirroring the web
 * `utils/broadcastAuthor.js` rules: compare the recorded author user id first,
 * then fall back to the sender label for legacy rows without an id.
 */
export function isOwnBroadcast(
  item: Pick<BroadcastRead, 'sender_user_id' | 'sender_name'>,
  user?: BroadcastActor | null,
): boolean {
  const mine = Number(user?.userId);
  if (!Number.isInteger(mine) || mine <= 0) {
    return false;
  }
  const author = senderIdOf(item);
  if (author !== null) {
    return author === mine;
  }
  const theirs = item.sender_name?.trim();
  if (!theirs) {
    return false;
  }
  const mineName = String(
    user?.displayName ||
      user?.name ||
      user?.fullName ||
      user?.username ||
      '',
  ).trim();
  if (!mineName) {
    return false;
  }
  return theirs.toLowerCase() === mineName.toLowerCase();
}

export function splitBroadcastsByAuthor(
  broadcasts: BroadcastRead[],
  user?: BroadcastActor | null,
): {posted: BroadcastRead[]; received: BroadcastRead[]} {
  const posted: BroadcastRead[] = [];
  const received: BroadcastRead[] = [];
  (broadcasts || []).forEach(item => {
    (isOwnBroadcast(item, user) ? posted : received).push(item);
  });
  return {posted, received};
}

export function canManageBroadcast(
  item: Pick<BroadcastRead, 'sender_user_id' | 'sender_name'>,
  actor?: BroadcastActor | null,
): boolean {
  const role = actor?.role;
  if (role === 'admin' || role === 'subadmin') {
    return true;
  }
  return role === 'staff' && isOwnBroadcast(item, actor);
}

export function broadcastScopeLabel(
  item: Pick<BroadcastRead, 'scope' | 'class_id' | 'route_id'>,
  classNames: ReadonlyMap<string, string>,
  routeNames: ReadonlyMap<string, string>,
): string {
  if (item.scope === 'class') {
    return `Class: ${classNames.get(String(item.class_id)) || 'Unknown class'}`;
  }
  if (item.scope === 'route') {
    return `Route: ${
      routeNames.get(String(item.route_id)) || `#${item.route_id}`
    }`;
  }
  if (item.scope === 'pilot') {
    return 'Pilots';
  }
  return 'Entire school';
}

export function validateBroadcastDateRange(
  from?: string | null,
  to?: string | null,
): string | null {
  if (from && to && from > to) {
    return 'From date must be on or before To date.';
  }
  return null;
}

function isWithinDateRange(
  item: Pick<BroadcastRead, 'created_at'>,
  from: string,
  to: string,
): boolean {
  const created = new Date(item.created_at);
  if (Number.isNaN(created.getTime())) {
    return !from && !to;
  }
  if (from && created < new Date(`${from}T00:00:00`)) {
    return false;
  }
  if (to && created > new Date(`${to}T23:59:59.999`)) {
    return false;
  }
  return true;
}

export function recentBroadcastCount(
  broadcasts: BroadcastRead[],
  nowMs: number = Date.now(),
): number {
  const cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
  return broadcasts.filter(item => {
    const timestamp = new Date(item.created_at || 0).getTime();
    return Number.isFinite(timestamp) && timestamp >= cutoff;
  }).length;
}

export function filterBroadcasts(
  broadcasts: BroadcastRead[],
  filters: BroadcastFilters,
  classNames: ReadonlyMap<string, string>,
  _routeNames: ReadonlyMap<string, string>,
): BroadcastRead[] {
  const query = filters.search.trim().toLowerCase();
  return [...broadcasts]
    .filter(
      item => filters.audience === 'all' || item.scope === filters.audience,
    )
    .filter(item => isWithinDateRange(item, filters.from, filters.to))
    .filter(item => {
      if (!query) {
        return true;
      }
      const className = classNames.get(String(item.class_id)) || '';
      return `${broadcastSenderName(item)} ${broadcastRoleName(item)} ${broadcastPreview(
        item,
      )} ${className}`
        .toLowerCase()
        .includes(query);
    })
    .sort((left, right) => {
      const leftTime = new Date(left.created_at || 0).getTime();
      const rightTime = new Date(right.created_at || 0).getTime();
      const safeLeft = Number.isNaN(leftTime) ? 0 : leftTime;
      const safeRight = Number.isNaN(rightTime) ? 0 : rightTime;
      return filters.sort === 'newest'
        ? safeRight - safeLeft
        : safeLeft - safeRight;
    });
}

export function broadcastToDraft(item: BroadcastRead): BroadcastDraft {
  return {
    scope: item.scope || 'school',
    classId: item.class_id ? String(item.class_id) : '',
    routeId: item.route_id ? String(item.route_id) : '',
    message: richTextToPlainText(item.message),
  };
}

export function validateBroadcastDraft(
  draft: BroadcastDraft,
  options: {editing: boolean},
): BroadcastDraftErrors {
  const errors: BroadcastDraftErrors = {};
  if (!richTextToPlainText(draft.message).trim()) {
    errors.message = 'Enter a message';
  }
  if (!options.editing) {
    if (draft.scope === 'class' && !draft.classId) {
      errors.classId = 'Select a class';
    }
    if (draft.scope === 'route' && !draft.routeId) {
      errors.routeId = 'Select a route';
    }
  }
  return errors;
}

export function buildBroadcastCreatePayload(
  draft: BroadcastDraft,
): BroadcastCreatePayload {
  return {
    scope: draft.scope,
    class_id: draft.scope === 'class' ? Number(draft.classId) : null,
    route_id: draft.scope === 'route' ? Number(draft.routeId) : null,
    message: draft.message.trim(),
  };
}

export function buildBroadcastUpdatePayload(
  draft: BroadcastDraft,
): BroadcastUpdatePayload {
  return {message: draft.message.trim()};
}

export function isBroadcastDraftDirty(
  draft: BroadcastDraft,
  initial: BroadcastDraft,
): boolean {
  return (
    draft.scope !== initial.scope ||
    draft.classId !== initial.classId ||
    draft.routeId !== initial.routeId ||
    draft.message !== initial.message
  );
}
