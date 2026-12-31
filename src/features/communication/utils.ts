import type {SchoolersBadgeTone} from '@/design-system';
import {
  categoryLabel,
  priorityTone,
  type QueryParams,
} from '@/shared/communication';
import {formatCalendarDate, formatDateTime, plainText} from '@/shared/format';
import {markAllReadMessage} from '@/features/notifications/utils';
import type {
  CommunicationItem,
  CommunicationSummary,
  FeedTab,
  FeedTabKey,
  UpcomingEvent,
} from './types';

export const FEED_PAGE_SIZE = 6;
export const IMPORTANT_PAGE_SIZE = 3;
export const EVENTS_LIMIT = 6;

export const FEED_TABS: readonly FeedTab[] = [
  {key: 'all', label: 'All'},
  {key: 'announcements', label: 'Announcements'},
  {key: 'notifications', label: 'Notifications'},
  {key: 'important', label: 'Important'},
];

export type SummaryCardKey = keyof CommunicationSummary;
export type SummaryCardTone = 'blue' | 'green' | 'amber' | 'purple';
export type CommunicationScreenTarget =
  | 'Announcements'
  | 'Notifications'
  | 'ParentNotificationPreferences';

export interface SummaryCardDefinition {
  key: SummaryCardKey;
  label: string;
  tone: SummaryCardTone;
  screen?: CommunicationScreenTarget;
}

export const SUMMARY_CARDS: readonly SummaryCardDefinition[] = [
  {
    key: 'total_announcements',
    label: 'Total Announcements',
    tone: 'blue',
    screen: 'Announcements',
  },
  {
    key: 'unread_notifications',
    label: 'Unread Notifications',
    tone: 'green',
    screen: 'Notifications',
  },
  {
    key: 'important_updates',
    label: 'Important Updates',
    tone: 'amber',
    screen: 'Announcements',
  },
  {
    key: 'upcoming_events',
    label: 'Upcoming Events',
    tone: 'purple',
  },
];

export type ChannelCardKey = 'in_app' | 'email' | 'sms' | 'push';

export interface ChannelCardDefinition {
  key: ChannelCardKey;
  title: string;
  detail: string;
}

// Availability comes from the preferences API; this list only supplies the
// icon, name and neutral description for channels the school has enabled.
export const CHANNEL_CARDS: readonly ChannelCardDefinition[] = [
  {
    key: 'in_app',
    title: 'In-App',
    detail: 'Delivered to this notification inbox.',
  },
  {
    key: 'email',
    title: 'Email',
    detail: 'Sent to the address on your parent account.',
  },
  {
    key: 'sms',
    title: 'SMS',
    detail: 'Text messages to the number on your parent account.',
  },
  {
    key: 'push',
    title: 'Push',
    detail: 'Alerts on the school mobile app.',
  },
];

export interface ChannelCardView {
  key: ChannelCardKey;
  title: string;
  detail: string;
  statusLabel: 'Checking' | 'Available' | 'Unavailable';
  tone: SchoolersBadgeTone;
}

export interface ChannelAvailabilityLike {
  available: boolean;
  reason?: string | null;
}

/**
 * Build a query bag for a parent endpoint. Empty filters are dropped so the
 * server is not asked to match an empty string, and the selected child is
 * passed as `student_id` when the parent has one selected.
 */
export function buildParentQuery(
  filters: Record<string, string | number | boolean | null | undefined> = {},
  studentId?: number | null,
): QueryParams {
  const query: QueryParams = {};
  if (studentId !== null && studentId !== undefined && String(studentId) !== '') {
    query.student_id = studentId;
  }
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '') {
      continue;
    }
    query[key] = value;
  }
  return query;
}

/** Server filter bag for the active feed tab and committed search term. */
export function buildCommunicationFeedParams(
  tab: FeedTabKey,
  search = '',
  studentId?: number | null,
): QueryParams {
  const filters: Record<string, string | number | boolean | undefined> = {
    page: 1,
    page_size: FEED_PAGE_SIZE,
  };
  if (search) {
    filters.search = search;
  }
  if (tab === 'announcements') {
    filters.type = 'announcement';
  }
  if (tab === 'notifications') {
    filters.type = 'notification';
  }
  if (tab === 'important') {
    filters.important_only = true;
  }
  return buildParentQuery(filters, studentId);
}

export function buildCommunicationSummaryParams(
  studentId?: number | null,
): QueryParams {
  return buildParentQuery({}, studentId);
}

export function buildUpcomingEventsParams(
  studentId?: number | null,
  limit: number = EVENTS_LIMIT,
): QueryParams {
  return buildParentQuery({limit}, studentId);
}

export function buildImportantNoticesParams(
  studentId?: number | null,
): QueryParams {
  return buildParentQuery(
    {page: 1, page_size: IMPORTANT_PAGE_SIZE, important_only: true},
    studentId,
  );
}

/**
 * Feed item badge tone: unread normal-priority notifications read as info,
 * otherwise the item's priority tone (urgent danger, important info, normal
 * neutral), mirroring the web `itemTone` helper.
 */
export function communicationItemTone(
  item: Pick<CommunicationItem, 'type' | 'read' | 'priority'>,
): SchoolersBadgeTone {
  if (item.type === 'notification' && !item.read && item.priority === 'normal') {
    return 'info';
  }
  return priorityTone(item.priority);
}

/** Web feed meta line: sender, timestamp, child and attachment indicator. */
export function communicationItemMeta(
  item: Pick<
    CommunicationItem,
    'sender' | 'created_at' | 'child_name' | 'attachment_indicator'
  >,
): string {
  const parts = [
    item.sender || 'School',
    formatDateTime(item.created_at),
    item.child_name,
    item.attachment_indicator ? 'Attachment' : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

/** Formats a start/end date pair, collapsing equal days to one date. */
export function formatDateRange(
  start?: string | null,
  end?: string | null,
): string {
  const first = formatCalendarDate(start);
  const last = formatCalendarDate(end);
  if (!first || !last) {
    return first || last;
  }
  return first === last ? first : `${first} – ${last}`;
}

export function communicationItemScreen(
  item: Pick<CommunicationItem, 'type'>,
): CommunicationScreenTarget {
  return item.type === 'notification' ? 'Notifications' : 'Announcements';
}

export function communicationItemCategoryLabel(
  item: Pick<CommunicationItem, 'category'>,
): string {
  return categoryLabel(item.category);
}

export function communicationItemDescription(
  item: Pick<CommunicationItem, 'description'>,
): string {
  return plainText(item.description);
}

export function eventDescription(
  event: Pick<UpcomingEvent, 'description'>,
): string {
  return plainText(event.description);
}

export function eventBadgeLabel(event: Pick<UpcomingEvent, 'event_type'>): string {
  return event.event_type;
}

export function summaryCardValue(
  summary: CommunicationSummary | null | undefined,
  key: SummaryCardKey,
): number {
  return summary?.[key] ?? 0;
}

export function channelCardView(
  channel: ChannelCardDefinition,
  channels?: Record<string, ChannelAvailabilityLike> | null,
): ChannelCardView {
  const info = channels?.[channel.key];
  const available = info?.available === true;
  return {
    key: channel.key,
    title: channel.title,
    detail: info?.reason || channel.detail,
    statusLabel: info
      ? available
        ? 'Available'
        : 'Unavailable'
      : 'Checking',
    tone: info ? (available ? 'success' : 'neutral') : 'neutral',
  };
}

export function communicationMarkAllMessage(updated: number): string {
  return markAllReadMessage(updated);
}
