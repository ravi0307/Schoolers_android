import type {SchoolersBadgeTone} from '@/design-system';
import {titleCase} from './format';

/**
 * Presentation metadata shared by the Schoolers communication modules
 * (announcements, notifications). Labels mirror
 * schoolers_frontend/src/utils/parentCommunication.js.
 */
export const COMMUNICATION_CATEGORY_LABELS: Record<string, string> = {
  general: 'General',
  academic: 'Academic',
  events: 'Events',
  holidays: 'Holidays',
  transport: 'Transport',
  administration: 'Administration',
  attendance: 'Attendance',
  academics: 'Academics',
  leave: 'Leave',
  gallery: 'Gallery',
  fees: 'Fees',
  announcement: 'Announcement',
  marks: 'Marks',
};

export const CHANNEL_LABELS: Record<string, string> = {
  in_app: 'In-App',
  email: 'Email',
  sms: 'SMS',
  push: 'Push',
};

export const CHANNEL_ORDER = ['in_app', 'email', 'sms', 'push'] as const;

/** Query parameter bag accepted by the communication list endpoints. */
export type QueryParams = Record<string, string | number | boolean>;

export function categoryLabel(value?: string | null): string {
  if (!value) {
    return 'General';
  }
  return COMMUNICATION_CATEGORY_LABELS[value] ?? titleCase(value);
}

export function channelLabel(value?: string | null): string {
  if (!value) {
    return 'Channel';
  }
  return CHANNEL_LABELS[value] ?? titleCase(value);
}

/** Global badge tones: urgent is red, important is blue, normal is muted. */
export function priorityTone(priority?: string | null): SchoolersBadgeTone {
  if (priority === 'urgent') {
    return 'danger';
  }
  if (priority === 'important') {
    return 'info';
  }
  return 'neutral';
}

export function priorityLabel(priority?: string | null): string {
  return titleCase(priority || 'normal');
}

/** Filter-sheet options mirroring the backend's accepted priority values. */
export const PRIORITY_FILTER_OPTIONS = [
  {label: 'Normal', value: 'normal'},
  {label: 'Important', value: 'important'},
  {label: 'Urgent', value: 'urgent'},
];

export const SORT_FILTER_OPTIONS = [
  {label: 'Newest first', value: 'newest'},
  {label: 'Oldest first', value: 'oldest'},
];

export const READ_STATUS_FILTER_OPTIONS = [
  {label: 'Unread', value: 'unread'},
  {label: 'Read', value: 'read'},
];

/**
 * Drops empty filter values before sending them as query params, so the
 * server is not asked to match empty strings.
 */
export function compactParams(
  params: Record<string, string | number | boolean | null | undefined>,
): QueryParams {
  const result: QueryParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined || value === '') {
      return;
    }
    result[key] = value;
  });
  return result;
}
