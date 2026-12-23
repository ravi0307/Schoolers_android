import type {FilterSection, FilterValues} from '@/design-system';
import {
  PRIORITY_FILTER_OPTIONS,
  READ_STATUS_FILTER_OPTIONS,
  SORT_FILTER_OPTIONS,
  categoryLabel,
  compactParams,
  type QueryParams,
} from '@/shared/communication';
import {formatCalendarDate, titleCase} from '@/shared/format';
import type {NotificationFilters} from './types';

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
