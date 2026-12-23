import type {FilterSection, FilterValues} from '@/design-system';
import {
  PRIORITY_FILTER_OPTIONS,
  SORT_FILTER_OPTIONS,
  categoryLabel,
  compactParams,
  type QueryParams,
} from '@/shared/communication';
import {formatDateTime} from '@/shared/format';
import type {
  AnnouncementFilters,
  ParentAnnouncement,
} from './types';

export const PAGE_SIZE = 10;

/** Categories the backend's ParentAnnouncement contract produces. */
export const ANNOUNCEMENT_CATEGORIES = [
  'general',
  'academic',
  'events',
  'holidays',
  'transport',
  'administration',
] as const;

export const EMPTY_ANNOUNCEMENT_FILTERS: AnnouncementFilters = {
  search: '',
  category: '',
  priority: '',
  read_status: '',
  sort: 'newest',
};

export const ANNOUNCEMENT_FILTER_SECTIONS: FilterSection[] = [
  {
    key: 'category',
    title: 'Category',
    options: ANNOUNCEMENT_CATEGORIES.map(value => ({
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
    options: [
      {label: 'Action needed', value: 'unread'},
      {label: 'Acknowledged', value: 'read'},
    ],
  },
  {
    key: 'sort',
    title: 'Sort',
    options: SORT_FILTER_OPTIONS,
  },
];

export function buildAnnouncementParams(
  filters: AnnouncementFilters,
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

export function announcementFilterValues(
  filters: AnnouncementFilters,
): FilterValues {
  return {
    category: filters.category ? [filters.category] : [],
    priority: filters.priority ? [filters.priority] : [],
    read_status: filters.read_status ? [filters.read_status] : [],
    sort: filters.sort ? [filters.sort] : [],
  };
}

export function applyAnnouncementFilterValues(
  values: FilterValues,
  current: AnnouncementFilters,
): AnnouncementFilters {
  return {
    ...current,
    category: values.category?.[0] ?? '',
    priority: values.priority?.[0] ?? '',
    read_status: values.read_status?.[0] ?? '',
    sort: values.sort?.[0] || 'newest',
  };
}

export function audienceLabel(
  announcement: Pick<ParentAnnouncement, 'scope' | 'class_id' | 'route_id'>,
): string {
  if (announcement.scope === 'class') {
    return `Class ${announcement.class_id ?? ''}`.trim();
  }
  if (announcement.scope === 'route') {
    return `Transport route ${announcement.route_id ?? ''}`.trim();
  }
  if (announcement.scope === 'school') {
    return 'Whole school';
  }
  return announcement.scope || '';
}

export function acknowledgementLabel(
  announcement: Pick<
    ParentAnnouncement,
    'acknowledgement_required' | 'acknowledged_at'
  >,
): string {
  if (!announcement.acknowledgement_required) {
    return 'Not required';
  }
  if (announcement.acknowledged_at) {
    return `Acknowledged ${formatDateTime(announcement.acknowledged_at)}`;
  }
  return 'Required — use the button below';
}

export function publishedLabel(value?: string | null): string {
  return formatDateTime(value) || 'Not yet published';
}

export function expiresLabel(value?: string | null): string {
  return formatDateTime(value) || 'No expiry';
}
