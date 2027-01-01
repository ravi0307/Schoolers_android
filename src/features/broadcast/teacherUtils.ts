/**
 * Pure helpers for the teacher Broadcasts module, ported from the web
 * `pages/teacher/TeacherBroadcasts.jsx` and `TeacherBroadcast.jsx` pages.
 * No React or API access lives here so the rules stay unit-testable.
 */

import type {SchoolersBadgeTone} from '@/design-system';
import {formatDateTime} from '@/shared/format';
import type {
  BroadcastActor,
  BroadcastCreatePayload,
  BroadcastRead,
  BroadcastUpdatePayload,
  TeacherBroadcastClass,
  TeacherBroadcastDraft,
  TeacherBroadcastDraftErrors,
  TeacherBroadcastFilters,
  TeacherBroadcastFormAction,
  TeacherBroadcastIconName,
  TeacherBroadcastKpiKey,
  TeacherBroadcastSort,
  TeacherBroadcastSortKey,
  TeacherBroadcastTab,
} from './types';
import {isOwnBroadcast, richTextToPlainText} from './utils';

export const TEACHER_BROADCAST_PAGE_SIZE = 10;
export const TEACHER_BROADCAST_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
export const TEACHER_BROADCAST_SNIPPET_LIMIT = 70;
export const TEACHER_BROADCAST_MAX_TITLE_LENGTH = 200;

export const TEACHER_BROADCAST_CATEGORIES = [
  'general',
  'academic',
  'events',
  'holidays',
  'transport',
  'administration',
] as const;

export const TEACHER_BROADCAST_PRIORITIES = [
  'normal',
  'important',
  'urgent',
] as const;

export const TEACHER_BROADCAST_CATEGORY_OPTIONS = TEACHER_BROADCAST_CATEGORIES.map(
  value => ({value, label: teacherBroadcastCategoryLabel(value)}),
);

export const TEACHER_BROADCAST_PRIORITY_OPTIONS = TEACHER_BROADCAST_PRIORITIES.map(
  value => ({value, label: teacherBroadcastCategoryLabel(value)}),
);

export const TEACHER_BROADCAST_AUDIENCE_FILTER_OPTIONS = [
  {value: 'all', label: 'All Audiences'},
  {value: 'school', label: 'School-wide'},
  {value: 'class', label: 'Class'},
  {value: 'route', label: 'Transport route'},
  {value: 'pilot', label: 'Pilot group'},
];

export const TEACHER_BROADCAST_STATUS_FILTER_OPTIONS = [
  {value: 'all', label: 'All Status'},
  {value: 'draft', label: 'Draft'},
  {value: 'published', label: 'Published'},
  {value: 'expired', label: 'Expired'},
  {value: 'archived', label: 'Archived'},
];

export const TEACHER_BROADCAST_DEFAULT_FILTERS: TeacherBroadcastFilters = {
  search: '',
  audience: 'all',
  category: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
};

export const TEACHER_BROADCAST_DEFAULT_SORT: TeacherBroadcastSort = {
  key: 'created_at',
  dir: 'desc',
};

export const TEACHER_BROADCAST_PUBLISH_NOTE =
  'Recipient totals are not provided by the broadcast service.';

export const TEACHER_BROADCAST_PERMISSION_NOTE =
  'Your sender name is attached by the server. Only audiences authorized for your account can be selected.';

export const TEACHER_BROADCAST_RECIPIENT_NOTE =
  'Recipient counts are not recorded for broadcasts.';

export const TEACHER_BROADCAST_DELIVERY_NOTE =
  'Recipient-level delivery, read receipts and open rates are not recorded for broadcasts, so no delivery totals are shown.';

export const TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE =
  'Attachment downloads are not available in the Android app yet.';

export const TEACHER_BROADCAST_ATTACHMENT_UPLOAD_NOTE =
  'Attachment uploads are not available in the Android app yet. Use the web portal to add files.';

export const TEACHER_BROADCAST_RICH_TEXT_NOTE =
  'Rich-text formatting is not available in the Android editor yet. Messages are edited and displayed as plain text.';

export const TEACHER_BROADCAST_EMPTY_MESSAGE =
  'This broadcast has no message.';

export interface TeacherBroadcastKpi {
  key: TeacherBroadcastKpiKey;
  label: string;
  value: number | string;
}

export interface TeacherBroadcastTabDefinition {
  key: TeacherBroadcastTab;
  label: string;
  count: number | string;
}

export interface TeacherBroadcastCounts {
  total: number;
  published: number;
  drafts: number;
  expired: number;
  archived: number;
}

export interface TeacherBroadcastDateParts {
  date: string;
  time: string;
}

export interface TeacherBroadcastValidationContext {
  classes: ReadonlyArray<TeacherBroadcastClass>;
  canSchoolBroadcast: boolean;
}

export interface TeacherResponsibilitiesLike {
  class_teacher_classes?: Array<{class_id?: number | null}> | null;
  subject_assignments?: Array<{class_id?: number | null}> | null;
  permissions?: string[] | null;
}

/** Maps publication status to the web list/detail label. */
export function teacherBroadcastStatusLabel(status?: string | null): string {
  switch (status) {
    case 'published':
      return 'Published';
    case 'draft':
      return 'Draft';
    case 'expired':
      return 'Expired';
    case 'archived':
      return 'Archived';
    default:
      return 'Unknown';
  }
}

/** Maps publication status to the design-system badge tone. */
export function teacherBroadcastStatusTone(
  status?: string | null,
): SchoolersBadgeTone {
  switch (status) {
    case 'published':
      return 'success';
    case 'draft':
      return 'warning';
    case 'expired':
      return 'danger';
    case 'archived':
      return 'neutral';
    default:
      return 'neutral';
  }
}

/** Web `titleCase` for categories and priorities (`events` -> `Events`). */
export function teacherBroadcastCategoryLabel(category?: string | null): string {
  return String(category || 'general')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

/** Web `broadcastIcon` category mapping, expressed as icon names. */
export function teacherBroadcastCategoryIcon(
  category?: string | null,
): TeacherBroadcastIconName {
  const key = String(category || '').toLowerCase();
  if (key.includes('academic')) {
    return 'book';
  }
  if (key.includes('event') || key.includes('holiday')) {
    return 'calendar';
  }
  if (key.includes('transport')) {
    return 'bus';
  }
  if (key.includes('administration')) {
    return 'info';
  }
  if (key.includes('general')) {
    return 'file';
  }
  return 'bell';
}

/** Web `scopeLabel` used by details and the row audience pill. */
export function teacherBroadcastScopeLabel(scope?: string | null): string {
  switch (scope) {
    case 'school':
      return 'Entire school';
    case 'class':
      return 'Class';
    case 'route':
      return 'Transport route';
    case 'pilot':
      return 'Pilot group';
    default:
      return 'Unknown audience';
  }
}

/** Web `classLabel`: class name when known, else `Class #<id>`/`Class`. */
export function teacherClassLabel(
  classId: number | string | null | undefined,
  classes: ReadonlyArray<TeacherBroadcastClass> = [],
): string {
  if (classId == null || classId === '') {
    return 'Class';
  }
  const match = classes.find(
    item => String(item.class_id) === String(classId),
  );
  const name = match?.name?.trim();
  return name || `Class #${classId}`;
}

/** List row audience label: class name/id for class scope, else scope label. */
export function teacherBroadcastAudienceLabel(
  broadcast: Pick<BroadcastRead, 'scope' | 'class_id'>,
  classes: ReadonlyArray<TeacherBroadcastClass> = [],
): string {
  if (broadcast.scope === 'class') {
    return teacherClassLabel(broadcast.class_id, classes);
  }
  return teacherBroadcastScopeLabel(broadcast.scope);
}

/** Recipient type shown in the form's Audience Summary. */
export function teacherBroadcastDraftScopeLabel(scope: string): string {
  return scope === 'class' ? 'Classes / Sections' : 'Whole School';
}

/** Audience label used by the publish confirmation dialog. */
export function teacherBroadcastDraftAudienceLabel(
  draft: Pick<TeacherBroadcastDraft, 'scope' | 'classId'>,
  classes: ReadonlyArray<TeacherBroadcastClass> = [],
): string {
  if (draft.scope === 'class') {
    return teacherClassLabel(draft.classId, classes);
  }
  return 'Entire school (authorized audience)';
}

/** Row/detail title fallback, matching the web list and drawer. */
export function teacherBroadcastTitle(
  item: Pick<BroadcastRead, 'title'>,
): string {
  return item.title || 'Untitled broadcast';
}

/** Flattens legacy rich-text messages into the native plain-text body. */
export function teacherBroadcastPlainMessage(
  value?: string | null,
): string {
  return richTextToPlainText(value);
}

/** Collapses a message into a one-line snippet capped at 70 characters. */
export function teacherBroadcastSnippet(
  value?: string | null,
  limit: number = TEACHER_BROADCAST_SNIPPET_LIMIT,
): string {
  const text = richTextToPlainText(value).replace(/\s+/g, ' ').trim();
  if (limit <= 0) {
    return '';
  }
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

/** Splits a timestamp into web-style `30 Dec 2026` / `9:00 AM` parts. */
export function teacherBroadcastDateParts(
  value?: string | null,
): TeacherBroadcastDateParts {
  if (!value) {
    return {date: '—', time: ''};
  }
  const formatted = formatDateTime(value);
  if (!formatted) {
    return {date: String(value), time: ''};
  }
  const [date, time = ''] = formatted.split(', ');
  return {date, time};
}

/**
 * Plain-message word/character counters shown under the editor.
 *
 * The native editor edits plain text directly, so counters use the message
 * as-is (trimmed) instead of stripping HTML-like content.
 */
export function teacherBroadcastMessageStats(value?: string | null): {
  plain: string;
  words: number;
  characters: number;
} {
  const plain = (value ?? '').trim();
  const words = plain ? plain.split(/\s+/).length : 0;
  return {plain, words, characters: plain.length};
}

/** Web `formatBytes` for broadcast attachment sizes. */
export function teacherBroadcastFileSize(size?: number | null): string {
  if (size === null || size === undefined) {
    return '';
  }
  const value = Number(size);
  if (!Number.isFinite(value)) {
    return '';
  }
  return value < 1024 * 1024
    ? `${Math.max(1, Math.round(value / 1024))} KB`
    : `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

/** KPI counts over the signed-in teacher's own broadcasts. */
export function teacherBroadcastCounts(
  ownBroadcasts: ReadonlyArray<BroadcastRead>,
): TeacherBroadcastCounts {
  const byStatus = (status: string) =>
    ownBroadcasts.filter(item => item.publication_status === status).length;
  return {
    total: ownBroadcasts.length,
    published: byStatus('published'),
    drafts: byStatus('draft'),
    expired: byStatus('expired'),
    archived: byStatus('archived'),
  };
}

export function teacherBroadcastKpis(
  counts: TeacherBroadcastCounts,
  loading = false,
): TeacherBroadcastKpi[] {
  const value = (count: number) => (loading ? '—' : count);
  return [
    {key: 'total', label: 'Total Broadcasts', value: value(counts.total)},
    {key: 'published', label: 'Published', value: value(counts.published)},
    {key: 'drafts', label: 'Drafts', value: value(counts.drafts)},
    {key: 'expired', label: 'Expired', value: value(counts.expired)},
    {key: 'archived', label: 'Archived', value: value(counts.archived)},
  ];
}

/** Tab counts mirroring the web folder tabs (unfiltered by search fields). */
export function teacherBroadcastTabs(
  ownBroadcasts: ReadonlyArray<BroadcastRead>,
  receivedBroadcasts: ReadonlyArray<BroadcastRead>,
  loading = false,
): TeacherBroadcastTabDefinition[] {
  const sentCount = ownBroadcasts.filter(
    item => item.publication_status !== 'draft',
  ).length;
  const draftCount = ownBroadcasts.filter(
    item => item.publication_status === 'draft',
  ).length;
  const value = (count: number) => (loading ? '—' : count);
  return [
    {key: 'sent', label: 'Sent Broadcasts', count: value(sentCount)},
    {key: 'drafts', label: 'Draft Broadcasts', count: value(draftCount)},
    {
      key: 'received',
      label: 'Received Broadcasts',
      count: value(receivedBroadcasts.length),
    },
  ];
}

/** Base rows for a folder tab, before search/filter/sort. */
export function teacherBroadcastTabItems(
  broadcasts: ReadonlyArray<BroadcastRead>,
  tab: TeacherBroadcastTab,
  user?: BroadcastActor | null,
): BroadcastRead[] {
  if (tab === 'received') {
    return broadcasts.filter(item => !isOwnBroadcast(item, user));
  }
  const own = broadcasts.filter(item => isOwnBroadcast(item, user));
  if (tab === 'drafts') {
    return own.filter(item => item.publication_status === 'draft');
  }
  return own.filter(item => item.publication_status !== 'draft');
}

/** Sorted unique category filter options (configured + observed values). */
export function teacherBroadcastCategoryOptions(
  items: ReadonlyArray<BroadcastRead>,
): Array<{value: string; label: string}> {
  const observed = items
    .map(item => item.category)
    .filter((value): value is string => Boolean(value));
  const categories = Array.from(
    new Set([...TEACHER_BROADCAST_CATEGORIES, ...observed]),
  ).sort();
  return categories.map(value => ({
    value,
    label: teacherBroadcastCategoryLabel(value),
  }));
}

/** Stable reset key for local pagination (mirrors the web `resetKey`). */
export function teacherBroadcastFiltersKey(
  tab: TeacherBroadcastTab,
  filters: TeacherBroadcastFilters,
): string {
  return `${tab}|${filters.search}|${filters.audience}|${filters.category}|${filters.status}|${filters.dateFrom}|${filters.dateTo}`;
}

export function teacherBroadcastHasActiveFilters(
  filters: TeacherBroadcastFilters,
): boolean {
  return (
    filters.search !== TEACHER_BROADCAST_DEFAULT_FILTERS.search ||
    filters.audience !== TEACHER_BROADCAST_DEFAULT_FILTERS.audience ||
    filters.category !== TEACHER_BROADCAST_DEFAULT_FILTERS.category ||
    filters.status !== TEACHER_BROADCAST_DEFAULT_FILTERS.status ||
    filters.dateFrom !== TEACHER_BROADCAST_DEFAULT_FILTERS.dateFrom ||
    filters.dateTo !== TEACHER_BROADCAST_DEFAULT_FILTERS.dateTo
  );
}

export function toggleTeacherBroadcastSort(
  current: TeacherBroadcastSort,
  key: TeacherBroadcastSortKey,
): TeacherBroadcastSort {
  if (current.key === key) {
    return {key, dir: current.dir === 'asc' ? 'desc' : 'asc'};
  }
  return {key, dir: 'desc'};
}

/** Immediate web-parity search/filter/sort over a tab's broadcasts. */
export function filterTeacherBroadcasts(
  items: ReadonlyArray<BroadcastRead>,
  filters: TeacherBroadcastFilters,
  sort: TeacherBroadcastSort,
): BroadcastRead[] {
  const needle = filters.search.trim().toLowerCase();
  const from = filters.dateFrom
    ? new Date(`${filters.dateFrom}T00:00:00`).getTime()
    : null;
  const to = filters.dateTo
    ? new Date(`${filters.dateTo}T23:59:59.999`).getTime()
    : null;
  return [...items]
    .filter(item => {
      if (
        filters.status !== 'all' &&
        item.publication_status !== filters.status
      ) {
        return false;
      }
      if (filters.category !== 'all' && item.category !== filters.category) {
        return false;
      }
      if (filters.audience !== 'all' && item.scope !== filters.audience) {
        return false;
      }
      const created = item.created_at
        ? new Date(item.created_at).getTime()
        : null;
      if (from != null && (created == null || created < from)) {
        return false;
      }
      if (to != null && (created == null || created > to)) {
        return false;
      }
      if (needle) {
        const haystack = `${item.title || ''} ${richTextToPlainText(
          item.message,
        )} ${item.sender_name || ''}`.toLowerCase();
        if (!haystack.includes(needle)) {
          return false;
        }
      }
      return true;
    })
    .sort((left, right) => {
      const leftDate = new Date(left[sort.key] || 0).getTime() || 0;
      const rightDate = new Date(right[sort.key] || 0).getTime() || 0;
      if (leftDate === rightDate) {
        return (
          new Date(right.created_at || 0).getTime() -
          new Date(left.created_at || 0).getTime()
        );
      }
      return sort.dir === 'asc' ? leftDate - rightDate : rightDate - leftDate;
    });
}

/** De-duplicated class ids from a teacher's responsibilities payload. */
export function teacherAllowedClassIds(
  responsibilities?: TeacherResponsibilitiesLike | null,
): number[] {
  const ids = new Set<number>();
  for (const row of responsibilities?.class_teacher_classes ?? []) {
    if (row?.class_id != null) {
      ids.add(Number(row.class_id));
    }
  }
  for (const row of responsibilities?.subject_assignments ?? []) {
    if (row?.class_id != null) {
      ids.add(Number(row.class_id));
    }
  }
  return Array.from(ids);
}

/** Filters the school class catalog down to the teacher's assigned classes. */
export function teacherAssignedClasses<T extends TeacherBroadcastClass>(
  classes: ReadonlyArray<T>,
  classIds: ReadonlyArray<number | string>,
): T[] {
  const allowed = new Set(classIds.map(id => String(id)));
  return classes.filter(item => allowed.has(String(item.class_id)));
}

/** Teachers need the `school_broadcast` permission for whole-school sends. */
export function teacherCanSchoolBroadcast(
  responsibilities?: Pick<TeacherResponsibilitiesLike, 'permissions'> | null,
): boolean {
  return (responsibilities?.permissions ?? []).includes('school_broadcast');
}

/** Fresh form draft; school scope is available only with permission. */
export function emptyTeacherBroadcastDraft(
  canSchoolBroadcast: boolean,
): TeacherBroadcastDraft {
  return {
    title: '',
    message: '',
    category: 'general',
    priority: 'normal',
    scope: canSchoolBroadcast ? 'school' : 'class',
    classId: '',
  };
}

/** Converts an existing draft row into editable plain-text form state. */
export function teacherBroadcastToDraft(
  item: BroadcastRead,
): TeacherBroadcastDraft {
  return {
    title: item.title || '',
    message: richTextToPlainText(item.message),
    category: item.category || 'general',
    priority: item.priority || 'normal',
    scope: item.scope || 'class',
    classId: item.class_id == null ? '' : String(item.class_id),
  };
}

/** First web-parity validation error, keyed to its field. */
export function validateTeacherBroadcastDraft(
  draft: TeacherBroadcastDraft,
  context: TeacherBroadcastValidationContext,
): TeacherBroadcastDraftErrors {
  if (!draft.title.trim()) {
    return {title: 'Enter an announcement title.'};
  }
  if (draft.title.trim().length > TEACHER_BROADCAST_MAX_TITLE_LENGTH) {
    return {title: 'The title must be 200 characters or fewer.'};
  }
  if (!draft.message.trim()) {
    return {message: 'Enter a message for your audience.'};
  }
  if (
    draft.scope === 'class' &&
    (!draft.classId ||
      !context.classes.some(
        item => String(item.class_id) === String(draft.classId),
      ))
  ) {
    return {classId: 'Choose a class that you are assigned to.'};
  }
  if (draft.scope === 'school' && !context.canSchoolBroadcast) {
    return {scope: 'You need school broadcast permission to use this audience.'};
  }
  return {};
}

export function isTeacherBroadcastDraftDirty(
  draft: TeacherBroadcastDraft,
  initial: TeacherBroadcastDraft,
): boolean {
  return (
    draft.title !== initial.title ||
    draft.message !== initial.message ||
    draft.category !== initial.category ||
    draft.priority !== initial.priority ||
    draft.scope !== initial.scope ||
    draft.classId !== initial.classId
  );
}

/** Create payload mirroring the web teacher broadcast form. */
export function buildTeacherBroadcastCreatePayload(
  draft: TeacherBroadcastDraft,
  publicationStatus: Extract<TeacherBroadcastFormAction, 'draft' | 'published'>,
): BroadcastCreatePayload {
  const message = draft.message.trim();
  return {
    scope: draft.scope,
    class_id: draft.scope === 'class' ? Number(draft.classId) : null,
    message,
    title: draft.title.trim(),
    description: message,
    category: draft.category,
    priority: draft.priority,
    publication_status: publicationStatus,
  };
}

/** Metadata PATCH payload for an existing draft (backend ignores scope). */
export function buildTeacherBroadcastUpdatePayload(
  draft: TeacherBroadcastDraft,
): BroadcastUpdatePayload {
  const message = draft.message.trim();
  return {
    title: draft.title.trim(),
    message,
    description: message,
    category: draft.category,
    priority: draft.priority,
  };
}

/** Second PATCH that publishes an existing draft. */
export function buildTeacherBroadcastPublishPayload(): BroadcastUpdatePayload {
  return {publication_status: 'published'};
}

export function isOwnBroadcastDraft(
  item: Pick<BroadcastRead, 'publication_status' | 'sender_user_id' | 'sender_name'>,
  user?: BroadcastActor | null,
): boolean {
  return (
    item.publication_status === 'draft' && isOwnBroadcast(item, user)
  );
}

export interface TeacherBroadcastEmptyState {
  title: string;
  description: string;
  showCreate: boolean;
}

export function teacherBroadcastEmptyState(
  tab: TeacherBroadcastTab,
): TeacherBroadcastEmptyState {
  if (tab === 'drafts') {
    return {
      title: 'No drafts',
      description: 'Save an announcement as a draft to continue it later.',
      showCreate: true,
    };
  }
  if (tab === 'received') {
    return {
      title: 'No received broadcasts',
      description:
        'Broadcasts that match your permissions and filters will appear here.',
      showCreate: false,
    };
  }
  return {
    title: 'No broadcasts found',
    description:
      'Broadcasts that match your permissions and filters will appear here.',
    showCreate: true,
  };
}
