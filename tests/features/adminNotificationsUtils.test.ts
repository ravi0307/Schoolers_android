import {
  ADMIN_NOTIFICATION_CATEGORIES,
  ADMIN_NOTIFICATION_CATEGORY_OPTIONS,
  ADMIN_NOTIFICATION_PAGE_SIZE_OPTIONS,
  ADMIN_NOTIFICATION_READ_STATUS_OPTIONS,
  ADMIN_NOTIFICATION_SORT_OPTIONS,
  DEFAULT_ADMIN_NOTIFICATION_PAGE_SIZE,
  EMPTY_ADMIN_NOTIFICATION_FILTERS,
  adminMarkAllResultMessage,
  adminNotificationActiveFilterCount,
  adminNotificationCategory,
  adminNotificationReadStatus,
  adminNotificationSender,
  adminNotificationTimestamp,
  adminNotificationTitle,
  filterAdminNotifications,
  formatAdminNotificationDate,
  isWithinLastNDays,
  summarizeAdminNotifications,
  validateAdminNotificationDateRange,
} from '@/features/notifications/utils';
import type {AdminNotificationRecord} from '@/features/notifications/types';

const NOW = new Date(2026, 11, 30, 10, 0, 0); // Wednesday 30 Dec 2026

function makeNotification(
  overrides: Partial<AdminNotificationRecord> = {},
): AdminNotificationRecord {
  return {
    notification_id: 1,
    school_id: 1,
    type: 'General',
    message: 'School reopens on Monday',
    status: 'Sent',
    sent_at: '2026-12-30T09:00:00',
    email_recipients: ['admin@example.com'],
    ...overrides,
  };
}

describe('admin notification helpers', () => {
  it('exposes the web filter, category and page-size options', () => {
    expect(ADMIN_NOTIFICATION_CATEGORIES).toEqual([
      'General',
      'Dues',
      'Activation',
    ]);
    expect(ADMIN_NOTIFICATION_CATEGORY_OPTIONS).toEqual([
      {value: '', label: 'All Categories'},
      {value: 'General', label: 'General'},
      {value: 'Dues', label: 'Dues'},
      {value: 'Activation', label: 'Activation'},
    ]);
    expect(ADMIN_NOTIFICATION_READ_STATUS_OPTIONS).toEqual([
      {value: '', label: 'All'},
      {value: 'Read', label: 'Read'},
      {value: 'Unread', label: 'Unread'},
    ]);
    expect(ADMIN_NOTIFICATION_SORT_OPTIONS).toEqual([
      {value: 'newest', label: 'Newest First'},
      {value: 'oldest', label: 'Oldest First'},
    ]);
    expect(ADMIN_NOTIFICATION_PAGE_SIZE_OPTIONS).toEqual([
      {value: '5', label: '5 per page'},
      {value: '10', label: '10 per page'},
      {value: '20', label: '20 per page'},
      {value: '50', label: '50 per page'},
    ]);
    expect(DEFAULT_ADMIN_NOTIFICATION_PAGE_SIZE).toBe(10);
    expect(EMPTY_ADMIN_NOTIFICATION_FILTERS).toEqual({
      search: '',
      category: '',
      readStatus: '',
      from: '',
      to: '',
      sort: 'newest',
      recentOnly: false,
    });
  });

  it('applies read-status, title, sender and timestamp fallbacks', () => {
    expect(adminNotificationReadStatus(makeNotification({status: 'Read'}))).toBe(
      'Read',
    );
    expect(adminNotificationReadStatus(makeNotification({status: 'Sent'}))).toBe(
      'Unread',
    );
    expect(
      adminNotificationReadStatus(
        makeNotification({status: 'Sent', is_read: true}),
      ),
    ).toBe('Read');
    expect(
      adminNotificationReadStatus(
        makeNotification({status: 'Sent', read: true}),
      ),
    ).toBe('Read');
    expect(
      adminNotificationReadStatus(
        makeNotification({status: 'Sent', read_at: '2026-12-30T10:00:00'}),
      ),
    ).toBe('Read');

    expect(adminNotificationTitle(makeNotification({message: '  Hello  '}))).toBe(
      'Hello',
    );
    expect(
      adminNotificationTitle(
        makeNotification({message: '   ', title: 'Legacy title'}),
      ),
    ).toBe('Legacy title');
    expect(
      adminNotificationTitle(
        makeNotification({message: '', title: null, type: 'Dues'}),
      ),
    ).toBe('Dues');
    expect(
      adminNotificationTitle(
        makeNotification({message: '', title: '', type: ''}),
      ),
    ).toBe('Untitled notification');
    expect(adminNotificationSender(makeNotification())).toBe('Master Admin');
    expect(adminNotificationSender(makeNotification({sender: '  Ravi '}))).toBe(
      'Ravi',
    );
    expect(adminNotificationCategory(makeNotification())).toBe('General');
    expect(adminNotificationCategory(makeNotification({type: ''}))).toBe(
      'General',
    );

    expect(
      adminNotificationTimestamp(
        makeNotification({
          sent_at: '2026-12-30T09:00:00',
          created_at: '2026-12-29T09:00:00',
        }),
      ),
    ).toBe('2026-12-30T09:00:00');
    expect(
      adminNotificationTimestamp(
        makeNotification({sent_at: null, created_at: '2026-12-29T09:00:00'}),
      ),
    ).toBe('2026-12-29T09:00:00');
    expect(
      adminNotificationTimestamp(
        makeNotification({
          sent_at: null,
          created_at: null,
          createdAt: '2026-12-28T09:00:00',
        }),
      ),
    ).toBe('2026-12-28T09:00:00');
    expect(
      adminNotificationTimestamp(
        makeNotification({
          sent_at: null,
          created_at: null,
          createdAt: null,
          timestamp: '2026-12-27T09:00:00',
        }),
      ),
    ).toBe('2026-12-27T09:00:00');
    expect(
      adminNotificationTimestamp(
        makeNotification({
          sent_at: null,
          created_at: null,
          createdAt: null,
          timestamp: null,
          date: '2026-12-26',
        }),
      ),
    ).toBe('2026-12-26');
    expect(
      adminNotificationTimestamp(
        makeNotification({
          sent_at: null,
          created_at: null,
          createdAt: null,
          timestamp: null,
          date: null,
        }),
      ),
    ).toBeNull();
  });

  it('formats dates and detects the last-seven-days window', () => {
    expect(formatAdminNotificationDate('2026-12-30T09:00:00')).toBe(
      '30 Dec 2026, 9:00 AM',
    );
    expect(formatAdminNotificationDate(null)).toBe('—');
    expect(formatAdminNotificationDate('not-a-date')).toBe('—');

    expect(isWithinLastNDays('2026-12-30T09:00:00', 7, NOW)).toBe(true);
    expect(isWithinLastNDays('2026-12-23T10:00:00', 7, NOW)).toBe(true);
    expect(isWithinLastNDays('2026-12-23T09:59:59', 7, NOW)).toBe(false);
    expect(isWithinLastNDays(null, 7, NOW)).toBe(false);
    expect(isWithinLastNDays('not-a-date', 7, NOW)).toBe(false);
  });

  it('summarizes totals, read status and recent notifications', () => {
    const summary = summarizeAdminNotifications(
      [
        makeNotification({
          notification_id: 1,
          status: 'Sent',
          sent_at: '2026-12-30T09:00:00',
        }),
        makeNotification({
          notification_id: 2,
          status: 'Read',
          sent_at: '2026-12-24T09:00:00',
        }),
        makeNotification({
          notification_id: 3,
          status: 'Sent',
          sent_at: '2026-12-20T09:00:00',
        }),
        makeNotification({
          notification_id: 4,
          is_read: true,
          sent_at: '2026-12-22T09:00:00',
        }),
      ],
      NOW,
    );
    expect(summary).toEqual({total: 4, unread: 2, read: 2, recent: 2});
  });

  it('recentOnly matches the Recent summary membership (undated records excluded)', () => {
    jest.useFakeTimers({
      doNotFake: [
        'nextTick',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'queueMicrotask',
      ],
    });
    jest.setSystemTime(NOW);
    try {
      const records = [
        makeNotification({
          notification_id: 1,
          message: 'Fresh notice',
          sent_at: '2026-12-30T09:00:00',
        }),
        makeNotification({
          notification_id: 2,
          message: 'Stale notice',
          sent_at: '2026-12-20T09:00:00',
        }),
        makeNotification({
          notification_id: 3,
          message: 'Undated notice',
          sent_at: null,
        }),
      ];

      const recentIds = filterAdminNotifications(records, {
        ...EMPTY_ADMIN_NOTIFICATION_FILTERS,
        recentOnly: true,
      }).map(item => item.notification_id);

      expect(recentIds).toEqual([1]);
      expect(summarizeAdminNotifications(records, NOW).recent).toBe(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('counts active filters and validates date ranges', () => {
    expect(adminNotificationActiveFilterCount(EMPTY_ADMIN_NOTIFICATION_FILTERS)).toBe(
      0,
    );
    expect(
      adminNotificationActiveFilterCount({
        search: '   ',
        category: '',
        readStatus: '',
        from: '',
        to: '',
        sort: 'oldest',
        recentOnly: false,
      }),
    ).toBe(0);
    expect(
      adminNotificationActiveFilterCount({
        search: ' fees ',
        category: 'Dues',
        readStatus: 'Unread',
        from: '2026-12-01',
        to: '2026-12-30',
        sort: 'newest',
        recentOnly: false,
      }),
    ).toBe(5);
    expect(
      adminNotificationActiveFilterCount({
        search: '',
        category: '',
        readStatus: '',
        from: '',
        to: '',
        sort: 'newest',
        recentOnly: true,
      }),
    ).toBe(1);

    expect(validateAdminNotificationDateRange('', '')).toBeNull();
    expect(
      validateAdminNotificationDateRange('2026-12-30', '2026-12-30'),
    ).toBeNull();
    expect(
      validateAdminNotificationDateRange('2026-12-01', '2026-12-30'),
    ).toBeNull();
    expect(
      validateAdminNotificationDateRange('2026-12-30', '2026-12-29'),
    ).toBe('From date must be on or before To date.');
  });

  it('filters by search, category, read status and inclusive date range', () => {
    const records = [
      makeNotification({
        notification_id: 1,
        type: 'General',
        message: 'School reopens Monday',
        status: 'Sent',
        sent_at: '2026-12-30T09:00:00',
      }),
      makeNotification({
        notification_id: 2,
        type: 'Dues',
        message: 'Term fees are due',
        status: 'Read',
        sent_at: '2026-12-29T09:00:00',
      }),
      makeNotification({
        notification_id: 3,
        type: 'Activation',
        message: 'Portal activated',
        status: 'Sent',
        sent_at: '2026-12-20T09:00:00',
      }),
      makeNotification({
        notification_id: 4,
        type: 'General',
        message: 'Holiday notice',
        status: 'Read',
        sent_at: null,
      }),
    ];

    const ids = (filters: Partial<typeof EMPTY_ADMIN_NOTIFICATION_FILTERS>) =>
      filterAdminNotifications(records, {
        ...EMPTY_ADMIN_NOTIFICATION_FILTERS,
        ...filters,
      }).map(item => item.notification_id);

    expect(ids({})).toEqual([1, 2, 3, 4]);
    expect(ids({search: '  FEES '})).toEqual([2]);
    expect(ids({search: 'activation'})).toEqual([3]);
    expect(ids({search: 'holiday'})).toEqual([4]);
    expect(ids({search: 'missing'})).toEqual([]);
    expect(ids({category: 'Dues'})).toEqual([2]);
    expect(ids({readStatus: 'Read'})).toEqual([2, 4]);
    expect(ids({readStatus: 'Unread'})).toEqual([1, 3]);
    expect(ids({from: '2026-12-29', to: '2026-12-30'})).toEqual([1, 2, 4]);
    expect(ids({from: '2026-12-21'})).toEqual([1, 2, 4]);
    expect(ids({to: '2026-12-20'})).toEqual([3, 4]);
    expect(
      ids({
        search: 'notice',
        category: 'General',
        readStatus: 'Read',
        from: '2026-12-01',
        to: '2026-12-31',
      }),
    ).toEqual([4]);
  });

  it('sorts newest first by default and oldest first on request without mutating input', () => {
    const records = [
      makeNotification({
        notification_id: 1,
        sent_at: '2026-12-20T09:00:00',
      }),
      makeNotification({
        notification_id: 2,
        sent_at: '2026-12-30T09:00:00',
      }),
      makeNotification({
        notification_id: 3,
        sent_at: '2026-12-25T09:00:00',
      }),
    ];
    const originalOrder = records.map(item => item.notification_id);

    expect(
      filterAdminNotifications(records, EMPTY_ADMIN_NOTIFICATION_FILTERS).map(
        item => item.notification_id,
      ),
    ).toEqual([2, 3, 1]);
    expect(
      filterAdminNotifications(records, {
        ...EMPTY_ADMIN_NOTIFICATION_FILTERS,
        sort: 'oldest',
      }).map(item => item.notification_id),
    ).toEqual([1, 3, 2]);
    expect(records.map(item => item.notification_id)).toEqual(originalOrder);
  });

  it('formats mark-all success and partial-failure messages', () => {
    expect(adminMarkAllResultMessage(1, 0)).toBe(
      'Marked 1 notification as read',
    );
    expect(adminMarkAllResultMessage(3, 0)).toBe(
      'Marked 3 notifications as read',
    );
    expect(adminMarkAllResultMessage(3, 1)).toBe(
      '2 marked as read, 1 could not be updated',
    );
    expect(adminMarkAllResultMessage(2, 2)).toBe(
      '0 marked as read, 2 could not be updated',
    );
  });
});
