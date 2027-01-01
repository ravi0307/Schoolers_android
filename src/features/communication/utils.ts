import type {SchoolersBadgeTone} from '@/design-system';
import {
  categoryLabel,
  priorityTone,
  type QueryParams,
} from '@/shared/communication';
import {formatCalendarDate, formatDateTime, plainText} from '@/shared/format';
import type {
  BroadcastRead,
  TeacherBroadcastsParams,
} from '@/features/broadcast/types';
import type {TeacherNotificationRecord} from '@/features/notifications/types';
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

// Teacher communication overview -------------------------------------------

export const TEACHER_NOTIFICATIONS_PAGE_SIZE = 100;
export const TEACHER_RECENT_BROADCASTS_LIMIT = 5;
export const TEACHER_RECENT_NOTIFICATIONS_LIMIT = 5;
export const TEACHER_RECENT_ACTIVITY_LIMIT = 4;
export const TEACHER_ACTIVITY_WINDOW_DAYS = 30;

const TEACHER_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export type TeacherIconName =
  | 'megaphone'
  | 'check'
  | 'file'
  | 'bell'
  | 'chart'
  | 'send'
  | 'calendar'
  | 'users'
  | 'flag'
  | 'info';

export type TeacherSummaryCardKey =
  | 'total_broadcasts'
  | 'published_broadcasts'
  | 'draft_broadcasts'
  | 'notifications_received'
  | 'unread_notifications'
  | 'communication_activity';

export type TeacherSummaryTone =
  | 'blue'
  | 'green'
  | 'amber'
  | 'purple'
  | 'red';

export type TeacherSummaryTarget = 'broadcasts' | 'notifications';

export interface TeacherSummaryCardDefinition {
  key: TeacherSummaryCardKey;
  label: string;
  tone: TeacherSummaryTone;
  note: string;
  target: TeacherSummaryTarget;
  icon: TeacherIconName;
}

export const TEACHER_SUMMARY_CARDS: readonly TeacherSummaryCardDefinition[] = [
  {
    key: 'total_broadcasts',
    label: 'Total Broadcasts',
    tone: 'blue',
    note: 'Created by you',
    target: 'broadcasts',
    icon: 'megaphone',
  },
  {
    key: 'published_broadcasts',
    label: 'Published Broadcasts',
    tone: 'green',
    note: 'Visible to recipients',
    target: 'broadcasts',
    icon: 'check',
  },
  {
    key: 'draft_broadcasts',
    label: 'Draft Broadcasts',
    tone: 'amber',
    note: 'Saved for later',
    target: 'broadcasts',
    icon: 'file',
  },
  {
    key: 'notifications_received',
    label: 'Notifications Received',
    tone: 'purple',
    note: 'Updates for your account',
    target: 'notifications',
    icon: 'bell',
  },
  {
    key: 'unread_notifications',
    label: 'Unread Notifications',
    tone: 'red',
    note: 'Awaiting your review',
    target: 'notifications',
    icon: 'bell',
  },
  {
    key: 'communication_activity',
    label: 'Communication Activity',
    tone: 'blue',
    note: 'In the last 30 days',
    target: 'broadcasts',
    icon: 'chart',
  },
];

export type TeacherQuickActionKey =
  | 'create-broadcast'
  | 'sent-broadcasts'
  | 'notifications'
  | 'drafts';

export type TeacherQuickActionTone = 'green' | 'blue' | 'purple' | 'amber';

export interface TeacherQuickActionDefinition {
  key: TeacherQuickActionKey;
  label: string;
  tone: TeacherQuickActionTone;
  target: TeacherSummaryTarget;
  icon: TeacherIconName;
}

export const TEACHER_QUICK_ACTIONS: readonly TeacherQuickActionDefinition[] = [
  {
    key: 'create-broadcast',
    label: 'Create Broadcast',
    tone: 'green',
    target: 'broadcasts',
    icon: 'megaphone',
  },
  {
    key: 'sent-broadcasts',
    label: 'Sent Broadcasts',
    tone: 'blue',
    target: 'broadcasts',
    icon: 'send',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    tone: 'purple',
    target: 'notifications',
    icon: 'bell',
  },
  {
    key: 'drafts',
    label: 'Drafts',
    tone: 'amber',
    target: 'broadcasts',
    icon: 'file',
  },
];

export interface TeacherSummaryMetrics {
  totalBroadcasts?: number | null;
  publishedBroadcasts?: number | null;
  draftBroadcasts?: number | null;
  notificationsTotal?: number | null;
  unreadNotifications?: number | null;
  activityCount?: number | null;
  broadcastsLoading?: boolean;
  notificationsLoading?: boolean;
  broadcastsUnavailable?: boolean;
  notificationsUnavailable?: boolean;
  unreadCountLoading?: boolean;
  unreadCountUnavailable?: boolean;
}

export type TeacherActivityTone = 'purple' | 'green' | 'amber' | 'blue';

export interface TeacherActivityEntry {
  id: string;
  kind: 'broadcast' | 'notification';
  sourceId: number;
  title: string;
  subject: string;
  date: string | null;
  tone: TeacherActivityTone;
  icon: TeacherIconName;
}

/** Server query bag for the teacher overview's recent notification list. */
export function buildTeacherNotificationsParams(): QueryParams {
  return {
    page: 1,
    page_size: TEACHER_NOTIFICATIONS_PAGE_SIZE,
    sort: 'newest',
  };
}

/** Mirrors the web `statusTone` helper for broadcast publication status. */
export function teacherBroadcastStatusTone(
  status?: string | null,
): SchoolersBadgeTone {
  if (status === 'published') {
    return 'success';
  }
  if (status === 'draft') {
    return 'warning';
  }
  return 'neutral';
}

/** Mirrors the web `statusLabel` helper (capitalised first letter). */
export function teacherBroadcastStatusLabel(status?: string | null): string {
  if (!status) {
    return 'Unknown';
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}

/** Audience label used by the web recent-broadcast table. */
export function teacherBroadcastAudienceLabel(
  broadcast: Pick<BroadcastRead, 'scope' | 'class_id'>,
): string {
  if (broadcast.scope === 'class') {
    return broadcast.class_id != null
      ? `Class #${broadcast.class_id}`
      : 'Class';
  }
  return 'School-wide';
}

function teacherDateValue(value?: string | null): Date | null {
  if (!value) {
    return null;
  }
  const calendarDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = calendarDay
    ? new Date(
        Number(calendarDay[1]),
        Number(calendarDay[2]) - 1,
        Number(calendarDay[3]),
      )
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function teacherTimestamp(value?: string | null): number {
  const date = teacherDateValue(value);
  return date ? date.getTime() : 0;
}

/** Compact timestamp like `15 Mar, 10:30 AM`; blank renders an em dash. */
export function teacherCompactDate(value?: string | null): string {
  if (!value) {
    return '—';
  }
  const date = teacherDateValue(value);
  if (!date) {
    return String(value);
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = TEACHER_MONTHS_SHORT[date.getMonth()];
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const meridiem = hours24 < 12 ? 'AM' : 'PM';
  return `${day} ${month}, ${hours12}:${minutes} ${meridiem}`;
}

/** Strips HTML and collapses whitespace, truncating with an ellipsis. */
export function teacherMessageSnippet(
  value?: string | null,
  limit = 98,
): string {
  const text = String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

export function teacherPublishedBroadcasts(
  broadcasts: BroadcastRead[],
): BroadcastRead[] {
  return broadcasts.filter(
    broadcast => broadcast.publication_status === 'published',
  );
}

export function teacherDraftBroadcasts(
  broadcasts: BroadcastRead[],
): BroadcastRead[] {
  return broadcasts.filter(
    broadcast => broadcast.publication_status === 'draft',
  );
}

/** Newest own broadcasts first, capped for the overview table. */
export function recentTeacherBroadcasts(
  broadcasts: BroadcastRead[],
  limit: number = TEACHER_RECENT_BROADCASTS_LIMIT,
): BroadcastRead[] {
  return [...broadcasts]
    .sort(
      (left, right) =>
        teacherTimestamp(right.created_at) -
        teacherTimestamp(left.created_at),
    )
    .slice(0, limit);
}

/** Web `activityTone` category colour buckets. */
export function teacherActivityTone(
  category?: string | null,
): TeacherActivityTone {
  const key = String(category || '').toLowerCase();
  if (key.includes('exam') || key.includes('mark')) {
    return 'purple';
  }
  if (
    key.includes('event') ||
    key.includes('holiday') ||
    key.includes('gallery')
  ) {
    return 'amber';
  }
  if (key.includes('leave') || key.includes('attendance')) {
    return 'green';
  }
  return 'blue';
}

/** Web `categoryIcon` mapping, expressed as icon names for the screen. */
export function teacherCategoryIcon(
  category?: string | null,
): TeacherIconName {
  const key = String(category || '').toLowerCase();
  if (key.includes('exam') || key.includes('time')) {
    return 'calendar';
  }
  if (key.includes('mark')) {
    return 'chart';
  }
  if (key.includes('meeting') || key.includes('staff')) {
    return 'users';
  }
  if (key.includes('event') || key.includes('quiz')) {
    return 'flag';
  }
  if (key.includes('notice') || key.includes('general')) {
    return 'info';
  }
  return 'bell';
}

/** Counts own broadcasts + notifications dated within the last 30 days. */
export function teacherActivityCount(
  broadcasts: BroadcastRead[],
  notifications: TeacherNotificationRecord[],
  now: number = Date.now(),
): number {
  const windowStart =
    now - TEACHER_ACTIVITY_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const broadcastTimes = broadcasts.map(broadcast =>
    teacherTimestamp(broadcast.published_at || broadcast.created_at),
  );
  const notificationTimes = notifications.map(notification =>
    teacherTimestamp(notification.created_at),
  );
  return [...broadcastTimes, ...notificationTimes].filter(
    time => time >= windowStart && time <= now,
  ).length;
}

/** Merged broadcast + notification activity feed, newest first. */
export function recentTeacherActivity(
  broadcasts: BroadcastRead[],
  notifications: TeacherNotificationRecord[],
  limit: number = TEACHER_RECENT_ACTIVITY_LIMIT,
): TeacherActivityEntry[] {
  const entries: TeacherActivityEntry[] = [
    ...broadcasts.map(
      (broadcast): TeacherActivityEntry => ({
        id: `broadcast-${broadcast.broadcast_id}`,
        kind: 'broadcast',
        sourceId: broadcast.broadcast_id,
        title:
          broadcast.publication_status === 'draft'
            ? 'Draft saved'
            : 'Broadcast published',
        subject: broadcast.title || 'Untitled broadcast',
        date: broadcast.published_at || broadcast.created_at || null,
        tone: broadcast.publication_status === 'draft' ? 'purple' : 'green',
        icon: broadcast.publication_status === 'draft' ? 'file' : 'check',
      }),
    ),
    ...notifications.map(
      (notification): TeacherActivityEntry => ({
        id: `notification-${notification.notification_id}`,
        kind: 'notification',
        sourceId: notification.notification_id,
        title: 'Notification received',
        subject: notification.title,
        date: notification.created_at,
        tone: teacherActivityTone(notification.category),
        icon: teacherCategoryIcon(notification.category),
      }),
    ),
  ];
  return entries
    .sort(
      (left, right) =>
        teacherTimestamp(right.date) - teacherTimestamp(left.date),
    )
    .slice(0, limit);
}

/** Web note under Communication Activity, warning when capped at 100 rows. */
export function teacherActivityNote(notificationCount: number): string {
  return notificationCount === TEACHER_NOTIFICATIONS_PAGE_SIZE
    ? 'In the last 30 days (may be more)'
    : 'In the last 30 days';
}

/** Dynamic note for a summary card. */
export function teacherSummaryNote(
  card: Pick<TeacherSummaryCardDefinition, 'key' | 'note'>,
  notificationCount: number,
): string {
  return card.key === 'communication_activity'
    ? teacherActivityNote(notificationCount)
    : card.note;
}

/** Summary card value with the web loading-placeholder rules. */
export function teacherSummaryValue(
  key: TeacherSummaryCardKey,
  metrics: TeacherSummaryMetrics = {},
): number | string {
  switch (key) {
    case 'total_broadcasts':
      return metrics.broadcastsLoading || metrics.broadcastsUnavailable
        ? '—'
        : metrics.totalBroadcasts ?? 0;
    case 'published_broadcasts':
      return metrics.broadcastsLoading || metrics.broadcastsUnavailable
        ? '—'
        : metrics.publishedBroadcasts ?? 0;
    case 'draft_broadcasts':
      return metrics.broadcastsLoading || metrics.broadcastsUnavailable
        ? '—'
        : metrics.draftBroadcasts ?? 0;
    case 'notifications_received':
      return metrics.notificationsLoading || metrics.notificationsUnavailable
        ? '—'
        : metrics.notificationsTotal ?? '—';
    case 'unread_notifications':
      return metrics.unreadCountLoading || metrics.unreadCountUnavailable
        ? '—'
        : metrics.unreadNotifications ?? 0;
    case 'communication_activity':
      return metrics.broadcastsLoading ||
        metrics.notificationsLoading ||
        metrics.broadcastsUnavailable ||
        metrics.notificationsUnavailable
        ? '—'
        : metrics.activityCount ?? 0;
  }
}

/** Labels used by the quick action cards, including server counts. */
export function teacherQuickActionLabel(
  key: TeacherQuickActionKey,
  counts: {unreadCount?: number | null; draftCount?: number | null} = {},
): string {
  if (key === 'notifications') {
    // An explicit null means the count is unavailable (loading or failed),
    // unlike an omitted count which defaults to zero.
    const value =
      counts.unreadCount === undefined ? 0 : counts.unreadCount ?? '—';
    return `Notifications (${value})`;
  }
  if (key === 'drafts') {
    const value =
      counts.draftCount === undefined ? 0 : counts.draftCount ?? '—';
    return `Drafts (${value})`;
  }
  if (key === 'sent-broadcasts') {
    return 'Sent Broadcasts';
  }
  return 'Create Broadcast';
}

/** Native navigation destinations mirroring the web TeacherCommunication links. */
export type TeacherCommunicationDestination =
  | {screen: 'Notifications'}
  | {screen: 'TeacherBroadcasts'; params?: TeacherBroadcastsParams};

export function teacherBroadcastDestination(
  broadcastId: number,
): TeacherCommunicationDestination {
  return {
    screen: 'TeacherBroadcasts',
    params: {broadcast: broadcastId},
  };
}

/** Summary card link mapping (`/teacher/broadcasts?...` / `/teacher/notifications`). */
export function teacherSummaryDestination(
  key: TeacherSummaryCardKey,
): TeacherCommunicationDestination {
  switch (key) {
    case 'total_broadcasts':
    case 'published_broadcasts':
      return {screen: 'TeacherBroadcasts', params: {tab: 'sent'}};
    case 'draft_broadcasts':
      return {screen: 'TeacherBroadcasts', params: {tab: 'drafts'}};
    case 'communication_activity':
      return {screen: 'TeacherBroadcasts'};
    case 'notifications_received':
    case 'unread_notifications':
    default:
      return {screen: 'Notifications'};
  }
}

/** Quick action link mapping (create / sent / notifications / drafts). */
export function teacherQuickActionDestination(
  key: TeacherQuickActionKey,
): TeacherCommunicationDestination {
  switch (key) {
    case 'create-broadcast':
      return {screen: 'TeacherBroadcasts', params: {create: true}};
    case 'sent-broadcasts':
      return {screen: 'TeacherBroadcasts', params: {tab: 'sent'}};
    case 'drafts':
      return {screen: 'TeacherBroadcasts', params: {tab: 'drafts'}};
    case 'notifications':
    default:
      return {screen: 'Notifications'};
  }
}
