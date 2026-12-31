import type {FilterSection, FilterValues} from '@/design-system';
import {
  CHANNEL_ORDER,
  PRIORITY_FILTER_OPTIONS,
  READ_STATUS_FILTER_OPTIONS,
  SORT_FILTER_OPTIONS,
  categoryLabel,
  channelLabel,
  compactParams,
  type QueryParams,
} from '@/shared/communication';
import {
  formatCalendarDate,
  formatDateTime,
  localDateKey,
  parseIsoDate,
  titleCase,
} from '@/shared/format';
import type {
  AdminNotificationFilters,
  AdminNotificationReadStatus,
  AdminNotificationRecord,
  AdminNotificationSummary,
  ChannelAvailability,
  DeliveryChannel,
  NotificationFilters,
  PreferenceDraft,
  PreferenceEntry,
  PreferenceUpdate,
} from './types';

export {CHANNEL_ORDER, channelLabel};

export const PAGE_SIZE = 10;

/** Categories produced for the parent inbox per the backend contract. */
export const PARENT_NOTIFICATION_CATEGORIES = [
  'attendance',
  'transport',
  'academics',
  'leave',
  'gallery',
  'fees',
  'general',
  'announcement',
  'events',
] as const;

/** Categories the backend's teacher-facing modules actually produce. */
export const TEACHER_NOTIFICATION_CATEGORIES = [
  'attendance',
  'marks',
  'gallery',
] as const;

export const EMPTY_NOTIFICATION_FILTERS: NotificationFilters = {
  search: '',
  category: '',
  priority: '',
  read_status: '',
  sort: 'newest',
};

// Parent notification preferences ------------------------------------------

/** Categories configurable in the parent notification preference matrix. */
export const PREFERENCE_CATEGORIES = [
  'attendance',
  'transport',
  'academics',
  'leave',
  'announcement',
  'gallery',
  'events',
  'fees',
  'general',
] as const;

export const UNREPORTED_CHANNEL_REASON =
  'Availability has not been reported by the server.';

export interface ChannelAvailabilitySummary {
  hasChannelInfo: boolean;
  title: string;
  description: string;
  availableChannels: DeliveryChannel[];
  unavailableChannels: DeliveryChannel[];
}

export interface PreferenceEntryState {
  key: string;
  checked: boolean;
  locked: boolean;
  label: 'Always on' | 'On' | 'Off' | 'Unavailable';
  hint: string | null;
}

export function preferenceKey(
  category: string,
  channel: DeliveryChannel,
): string {
  return `${category}:${channel}`;
}

export function draftFromPreferences(
  preferences?: readonly PreferenceEntry[] | null,
): PreferenceDraft {
  const draft: PreferenceDraft = {};
  for (const entry of preferences || []) {
    draft[preferenceKey(entry.category, entry.channel)] = Boolean(entry.enabled);
  }
  return draft;
}

export function indexPreferenceEntries(
  preferences?: readonly PreferenceEntry[] | null,
): Map<string, PreferenceEntry> {
  const map = new Map<string, PreferenceEntry>();
  for (const entry of preferences || []) {
    map.set(preferenceKey(entry.category, entry.channel), entry);
  }
  return map;
}

export function isPreferencesDirty(
  draft: PreferenceDraft | null | undefined,
  entries: ReadonlyMap<string, PreferenceEntry>,
): boolean {
  if (!draft) {
    return false;
  }
  for (const [key, entry] of entries) {
    if (entry.mandatory || !entry.available) {
      continue;
    }
    if (Boolean(draft[key]) !== Boolean(entry.enabled)) {
      return true;
    }
  }
  return false;
}

export function optionalPreferenceUpdates(
  entries: ReadonlyMap<string, PreferenceEntry>,
  values: PreferenceDraft,
): PreferenceUpdate[] {
  const updates: PreferenceUpdate[] = [];
  for (const [key, entry] of entries) {
    if (entry.mandatory || !entry.available) {
      continue;
    }
    updates.push({
      category: entry.category,
      channel: entry.channel,
      enabled: Boolean(values[key]),
    });
  }
  return updates;
}

/** Every optional available preference on, matching the web Reset action. */
export function resetPreferenceDraft(
  entries: ReadonlyMap<string, PreferenceEntry>,
): PreferenceDraft {
  const draft: PreferenceDraft = {};
  for (const [key, entry] of entries) {
    draft[key] = entry.mandatory || entry.available;
  }
  return draft;
}

export function channelAvailabilityFor(
  channels: Record<string, ChannelAvailability> | null | undefined,
  channel: DeliveryChannel,
): ChannelAvailability {
  return (
    channels?.[channel] ?? {
      available: false,
      reason: UNREPORTED_CHANNEL_REASON,
    }
  );
}

export function channelAvailabilitySummary(
  channels?: Record<string, ChannelAvailability> | null,
): ChannelAvailabilitySummary {
  const hasChannelInfo = Boolean(channels);
  if (!hasChannelInfo) {
    return {
      hasChannelInfo,
      title: 'Checking available channels',
      description: 'Loading delivery channel availability.',
      availableChannels: [],
      unavailableChannels: [],
    };
  }

  const availableChannels = CHANNEL_ORDER.filter(
    channel => Boolean(channels?.[channel]?.available),
  );
  const unavailableChannels = CHANNEL_ORDER.filter(
    channel => Boolean(channels?.[channel]) && !channels?.[channel]?.available,
  );
  const title = `${availableChannels.length} channel${
    availableChannels.length === 1 ? '' : 's'
  } currently available`;
  let description = availableChannels.length
    ? `${availableChannels.map(channel => channelLabel(channel)).join(' and ')} ${
        availableChannels.length === 1 ? 'is' : 'are'
      } active.`
    : 'No delivery channel is configured for this school yet.';
  if (unavailableChannels.length > 0) {
    description += ` ${unavailableChannels
      .map(channel => channelLabel(channel))
      .join(' and ')} ${
      unavailableChannels.length === 1 ? 'is' : 'are'
    } not connected and ${
      unavailableChannels.length === 1 ? 'stays' : 'stay'
    } switched off until the school enables a provider.`;
  }

  return {
    hasChannelInfo,
    title,
    description,
    availableChannels,
    unavailableChannels,
  };
}

export function preferenceEntryState(
  entry: PreferenceEntry,
  draft: PreferenceDraft,
): PreferenceEntryState {
  const key = preferenceKey(entry.category, entry.channel);
  const locked = entry.mandatory || !entry.available;
  const checked = locked ? entry.mandatory : Boolean(draft[key]);
  let label: PreferenceEntryState['label'];
  if (entry.mandatory) {
    label = 'Always on';
  } else if (entry.available) {
    label = checked ? 'On' : 'Off';
  } else {
    label = 'Unavailable';
  }
  let hint: string | null = null;
  if (entry.mandatory) {
    hint = 'Required for all notifications';
  } else if (!entry.available) {
    hint = entry.reason || 'This channel is unavailable';
  }
  return {key, checked, locked, label, hint};
}

export function notificationFilterSections(
  categories: readonly string[],
): FilterSection[] {
  return [
    {
      key: 'category',
      title: 'Category',
      options: categories.map(value => ({
        label: categoryLabel(value),
        value,
      })),
    },
    {
      key: 'priority',
      title: 'Priority',
      options: PRIORITY_FILTER_OPTIONS,
    },
    {
      key: 'read_status',
      title: 'Status',
      options: READ_STATUS_FILTER_OPTIONS,
    },
    {
      key: 'sort',
      title: 'Sort',
      options: SORT_FILTER_OPTIONS,
    },
  ];
}

export function buildNotificationParams(
  filters: NotificationFilters,
  page: number,
  pageSize: number = PAGE_SIZE,
): QueryParams {
  return compactParams({
    search: filters.search,
    category: filters.category,
    priority: filters.priority,
    read_status: filters.read_status,
    sort: filters.sort || 'newest',
    page,
    page_size: pageSize,
  });
}

export function notificationFilterValues(
  filters: NotificationFilters,
): FilterValues {
  return {
    category: filters.category ? [filters.category] : [],
    priority: filters.priority ? [filters.priority] : [],
    read_status: filters.read_status ? [filters.read_status] : [],
    sort: filters.sort ? [filters.sort] : [],
  };
}

export function applyNotificationFilterValues(
  values: FilterValues,
  current: NotificationFilters,
): NotificationFilters {
  return {
    ...current,
    category: values.category?.[0] ?? '',
    priority: values.priority?.[0] ?? '',
    read_status: values.read_status?.[0] ?? '',
    sort: values.sort?.[0] || 'newest',
  };
}

export function markAllReadMessage(updated: number): string {
  return `Marked ${updated} notification${updated === 1 ? '' : 's'} as read`;
}

export function notificationModuleLabel(record: {
  source_module?: string | null;
  source_type?: string | null;
}): string {
  return titleCase(record.source_module || record.source_type || 'general');
}

export interface NotificationContextRow {
  label: string;
  value: string;
}

/**
 * Formats the identifiers already stored on a notification's
 * `source_event_key`/`source_type` into display rows, mirroring
 * `schoolers_frontend/src/utils/parentCommunication.js`.
 */
export function notificationContext(notification: {
  source_event_key?: string | null;
  source_type?: string | null;
}): NotificationContextRow[] {
  const parts = String(notification.source_event_key || '')
    .split(':')
    .filter(Boolean);
  const [prefix] = parts;
  const rows: NotificationContextRow[] = [];

  if (prefix === 'attendance') {
    if (parts[2]) {
      rows.push({label: 'Attendance date', value: formatCalendarDate(parts[2])});
    }
    if (parts[3]) {
      rows.push({label: 'Status', value: titleCase(parts[3])});
    }
  } else if (prefix === 'transport') {
    if (parts[1]) {
      rows.push({label: 'Route', value: `#${parts[1]}`});
    }
    if (parts[3]) {
      rows.push({label: 'Outcome', value: titleCase(parts[3])});
    }
    if (parts[4]) {
      rows.push({label: 'Recorded', value: formatCalendarDate(parts[4])});
    }
  } else if (prefix === 'trip') {
    if (parts[1]) {
      rows.push({label: 'Trip', value: `#${parts[1]}`});
    }
    if (parts[3]) {
      rows.push({label: 'Journey', value: titleCase(parts[3])});
    }
    if (parts[4]) {
      rows.push({label: 'Outcome', value: titleCase(parts[4])});
    }
  } else if (prefix === 'exam') {
    if (parts[1]) {
      rows.push({label: 'Examination', value: `#${parts[1]}`});
    }
    for (let index = 2; index < parts.length - 1; index += 2) {
      const field = parts[index];
      if (field === 'student' || field === 'session') {
        if (field === 'session' && parts[index + 1]) {
          rows.push({
            label: 'Academic session',
            value: `#${parts[index + 1]}`,
          });
        }
        continue;
      }
      rows.push({label: titleCase(field), value: titleCase(parts[index + 1])});
    }
    if (parts[parts.length - 1] === 'published') {
      rows.push({label: 'Publication', value: 'Published'});
    }
  } else if (prefix === 'leave') {
    if (parts[1]) {
      rows.push({label: 'Leave request', value: `#${parts[1]}`});
    }
    if (parts[2]) {
      rows.push({label: 'Decision', value: titleCase(parts[2])});
    }
  } else if (prefix === 'media') {
    if (parts[1]) {
      rows.push({label: 'Album', value: `#${parts[1]}`});
    }
    if (parts[2]) {
      rows.push({label: 'Status', value: titleCase(parts[2])});
    }
  } else if (prefix === 'broadcast') {
    if (parts[1]) {
      rows.push({label: 'Announcement', value: `#${parts[1]}`});
    }
    if (parts[2]) {
      rows.push({label: 'Action', value: titleCase(parts[2])});
    }
  } else if (parts.length > 1) {
    rows.push({label: 'Reference', value: parts.slice(1).join(':')});
  }

  if (rows.length === 0 && notification.source_type) {
    rows.push({label: 'Event', value: titleCase(notification.source_type)});
  }
  return rows;
}

// Admin notifications -------------------------------------------------------

export const DEFAULT_ADMIN_NOTIFICATION_PAGE_SIZE = 10;

export const ADMIN_NOTIFICATION_CATEGORIES = [
  'General',
  'Dues',
  'Activation',
] as const;

export const ADMIN_NOTIFICATION_CATEGORY_OPTIONS = [
  {value: '', label: 'All Categories'},
  ...ADMIN_NOTIFICATION_CATEGORIES.map(category => ({
    value: category,
    label: category,
  })),
];

export const ADMIN_NOTIFICATION_READ_STATUS_OPTIONS = [
  {value: '', label: 'All'},
  {value: 'Read', label: 'Read'},
  {value: 'Unread', label: 'Unread'},
];

export const ADMIN_NOTIFICATION_SORT_OPTIONS = [
  {value: 'newest', label: 'Newest First'},
  {value: 'oldest', label: 'Oldest First'},
];

export const ADMIN_NOTIFICATION_PAGE_SIZE_OPTIONS = [5, 10, 20, 50].map(
  size => ({value: String(size), label: `${size} per page`}),
);

export const EMPTY_ADMIN_NOTIFICATION_FILTERS: AdminNotificationFilters = {
  search: '',
  category: '',
  readStatus: '',
  from: '',
  to: '',
  sort: 'newest',
  recentOnly: false,
};

/** Mirrors the web `readStatusOf` fallbacks for legacy/alternate row shapes. */
export function adminNotificationReadStatus(
  record: Pick<
    AdminNotificationRecord,
    'status' | 'is_read' | 'read' | 'read_at'
  >,
): AdminNotificationReadStatus {
  if (
    record.status === 'Read' ||
    record.is_read ||
    record.read ||
    Boolean(record.read_at)
  ) {
    return 'Read';
  }
  return 'Unread';
}

/** Web row/detail timestamp precedence: sent_at first, then legacy fields. */
export function adminNotificationTimestamp(
  record: Pick<
    AdminNotificationRecord,
    'sent_at' | 'created_at' | 'createdAt' | 'timestamp' | 'date'
  >,
): string | null {
  return (
    record.sent_at ||
    record.created_at ||
    record.createdAt ||
    record.timestamp ||
    record.date ||
    null
  );
}

export function adminNotificationTitle(
  record: Pick<AdminNotificationRecord, 'message' | 'title' | 'type'>,
): string {
  return (
    record.message?.trim() ||
    record.title?.trim() ||
    record.type?.trim() ||
    'Untitled notification'
  );
}

export function adminNotificationCategory(
  record: Pick<AdminNotificationRecord, 'type'>,
): string {
  return record.type?.trim() || 'General';
}

export function adminNotificationSender(
  record: Pick<AdminNotificationRecord, 'sender'>,
): string {
  return record.sender?.trim() || 'Master Admin';
}

export function formatAdminNotificationDate(value?: string | null): string {
  return formatDateTime(value) || '—';
}

function notificationTime(record: AdminNotificationRecord): number {
  const timestamp = adminNotificationTimestamp(record);
  if (!timestamp) {
    return 0;
  }
  const parsed = parseIsoDate(timestamp);
  const time = parsed.getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function isWithinLastNDays(
  iso: string | null | undefined,
  days: number,
  now: Date = new Date(),
): boolean {
  if (!iso) {
    return false;
  }
  const parsed = parseIsoDate(iso);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - days);
  return parsed >= cutoff;
}

export function summarizeAdminNotifications(
  records: readonly AdminNotificationRecord[],
  now: Date = new Date(),
): AdminNotificationSummary {
  let unread = 0;
  let read = 0;
  let recent = 0;
  records.forEach(record => {
    if (adminNotificationReadStatus(record) === 'Unread') {
      unread += 1;
    } else {
      read += 1;
    }
    if (isWithinLastNDays(adminNotificationTimestamp(record), 7, now)) {
      recent += 1;
    }
  });
  return {total: records.length, unread, read, recent};
}

export function adminNotificationActiveFilterCount(
  filters: AdminNotificationFilters,
): number {
  let count = 0;
  if (filters.search.trim()) {
    count += 1;
  }
  if (filters.category) {
    count += 1;
  }
  if (filters.readStatus) {
    count += 1;
  }
  if (filters.from) {
    count += 1;
  }
  if (filters.to) {
    count += 1;
  }
  if (filters.recentOnly) {
    count += 1;
  }
  return count;
}

export function validateAdminNotificationDateRange(
  from?: string | null,
  to?: string | null,
): string | null {
  if (from && to && from > to) {
    return 'From date must be on or before To date.';
  }
  return null;
}

export function filterAdminNotifications(
  records: readonly AdminNotificationRecord[],
  filters: AdminNotificationFilters,
): AdminNotificationRecord[] {
  const query = filters.search.trim().toLowerCase();
  return records
    .filter(record => {
      const haystack = `${record.title || record.type || ''} ${
        record.message || ''
      }`.toLowerCase();
      if (query && !haystack.includes(query)) {
        return false;
      }
      if (filters.category && adminNotificationCategory(record) !== filters.category) {
        return false;
      }
      if (
        filters.readStatus &&
        adminNotificationReadStatus(record) !== filters.readStatus
      ) {
        return false;
      }
      if (filters.recentOnly) {
        // Same membership rule as the Recent summary card: undated records
        // are never "recent".
        if (!isWithinLastNDays(adminNotificationTimestamp(record), 7)) {
          return false;
        }
      }
      if (filters.from || filters.to) {
        const timestamp = adminNotificationTimestamp(record);
        if (timestamp) {
          const parsed = parseIsoDate(timestamp);
          if (!Number.isNaN(parsed.getTime())) {
            const dayKey = localDateKey(parsed);
            if (filters.from && dayKey < filters.from) {
              return false;
            }
            if (filters.to && dayKey > filters.to) {
              return false;
            }
          }
        }
      }
      return true;
    })
    .sort((left, right) => {
      const difference = notificationTime(left) - notificationTime(right);
      return filters.sort === 'oldest' ? difference : -difference;
    });
}

export function adminMarkAllResultMessage(
  total: number,
  failed: number,
): string {
  if (failed <= 0) {
    return `Marked ${total} notification${total === 1 ? '' : 's'} as read`;
  }
  return `${total - failed} marked as read, ${failed} could not be updated`;
}
