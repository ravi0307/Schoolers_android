import {
  CHANNEL_CARDS,
  EVENTS_LIMIT,
  FEED_PAGE_SIZE,
  FEED_TABS,
  IMPORTANT_PAGE_SIZE,
  SUMMARY_CARDS,
  buildCommunicationFeedParams,
  buildCommunicationSummaryParams,
  buildImportantNoticesParams,
  buildParentQuery,
  buildUpcomingEventsParams,
  channelCardView,
  communicationItemCategoryLabel,
  communicationItemDescription,
  communicationItemMeta,
  communicationItemScreen,
  communicationItemTone,
  communicationMarkAllMessage,
  eventBadgeLabel,
  eventDescription,
  formatDateRange,
  summaryCardValue,
} from '@/features/communication/utils';
import type {CommunicationItem} from '@/features/communication/types';

function makeItem(
  overrides: Partial<CommunicationItem> = {},
): CommunicationItem {
  return {
    id: 10,
    type: 'notification',
    category: 'attendance',
    priority: 'normal',
    title: 'Attendance alert',
    description: '<p>Aarav was <b>marked absent</b></p>',
    sender: 'Class Teacher',
    created_at: '2026-03-15T10:30:00',
    student_id: 7,
    child_name: 'Aarav Rao',
    read: false,
    attachment_indicator: false,
    acknowledgement_required: false,
    acknowledged: false,
    deep_link: null,
    ...overrides,
  };
}

describe('parent communication utils', () => {
  it('exposes web-parity tabs, summary cards and channel card definitions', () => {
    expect(FEED_TABS).toEqual([
      {key: 'all', label: 'All'},
      {key: 'announcements', label: 'Announcements'},
      {key: 'notifications', label: 'Notifications'},
      {key: 'important', label: 'Important'},
    ]);
    expect(FEED_PAGE_SIZE).toBe(6);
    expect(IMPORTANT_PAGE_SIZE).toBe(3);
    expect(EVENTS_LIMIT).toBe(6);

    expect(SUMMARY_CARDS.map(card => [card.key, card.label, card.tone, card.screen])).toEqual([
      ['total_announcements', 'Total Announcements', 'blue', 'Announcements'],
      ['unread_notifications', 'Unread Notifications', 'green', 'Notifications'],
      ['important_updates', 'Important Updates', 'amber', 'Announcements'],
      ['upcoming_events', 'Upcoming Events', 'purple', undefined],
    ]);

    expect(CHANNEL_CARDS).toEqual([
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
    ]);
  });

  it('builds parent queries with child scope and drops empty filters', () => {
    expect(
      buildParentQuery(
        {
          search: '',
          category: null,
          priority: undefined,
          page: 1,
          important_only: true,
          limit: 6,
          zero: 0,
        },
        7,
      ),
    ).toEqual({
      student_id: 7,
      page: 1,
      important_only: true,
      limit: 6,
      zero: 0,
    });
    expect(buildParentQuery({}, null)).toEqual({});
    expect(buildParentQuery({search: 'sports'}, 0)).toEqual({
      student_id: 0,
      search: 'sports',
    });
    expect(buildParentQuery({}, undefined)).toEqual({});
  });

  it('maps feed tabs and committed search terms to server parameters', () => {
    expect(buildCommunicationFeedParams('all', '', 7)).toEqual({
      student_id: 7,
      page: 1,
      page_size: 6,
    });
    expect(buildCommunicationFeedParams('announcements', 'sports', 7)).toEqual({
      student_id: 7,
      page: 1,
      page_size: 6,
      search: 'sports',
      type: 'announcement',
    });
    expect(buildCommunicationFeedParams('notifications', '', 7)).toEqual({
      student_id: 7,
      page: 1,
      page_size: 6,
      type: 'notification',
    });
    expect(buildCommunicationFeedParams('important', 'fees', 7)).toEqual({
      student_id: 7,
      page: 1,
      page_size: 6,
      search: 'fees',
      important_only: true,
    });
    expect(buildCommunicationFeedParams('all', '', null)).toEqual({
      page: 1,
      page_size: 6,
    });
  });

  it('builds summary, events and important-notice queries', () => {
    expect(buildCommunicationSummaryParams(7)).toEqual({student_id: 7});
    expect(buildCommunicationSummaryParams(null)).toEqual({});
    expect(buildUpcomingEventsParams(7)).toEqual({student_id: 7, limit: 6});
    expect(buildUpcomingEventsParams(7, 3)).toEqual({student_id: 7, limit: 3});
    expect(buildUpcomingEventsParams(null)).toEqual({limit: 6});
    expect(buildImportantNoticesParams(7)).toEqual({
      student_id: 7,
      page: 1,
      page_size: 3,
      important_only: true,
    });
  });

  it('mirrors item tone and feed metadata formatting', () => {
    expect(
      communicationItemTone({type: 'notification', read: false, priority: 'normal'}),
    ).toBe('info');
    expect(
      communicationItemTone({type: 'notification', read: true, priority: 'normal'}),
    ).toBe('neutral');
    expect(
      communicationItemTone({type: 'notification', read: false, priority: 'important'}),
    ).toBe('info');
    expect(
      communicationItemTone({type: 'announcement', read: false, priority: 'urgent'}),
    ).toBe('danger');
    expect(
      communicationItemTone({type: 'announcement', read: false, priority: 'important'}),
    ).toBe('info');

    expect(communicationItemMeta(makeItem())).toBe(
      'Class Teacher · 15 Mar 2026, 10:30 AM · Aarav Rao',
    );
    expect(
      communicationItemMeta(
        makeItem({
          sender: null,
          created_at: null,
          child_name: null,
          attachment_indicator: true,
        }),
      ),
    ).toBe('School · Attachment');
    expect(
      communicationItemMeta(
        makeItem({
          sender: 'Principal',
          child_name: null,
          attachment_indicator: false,
        }),
      ),
    ).toBe('Principal · 15 Mar 2026, 10:30 AM');
  });

  it('formats date ranges, labels, descriptions and target screens', () => {
    expect(formatDateRange('2026-03-20', '2026-03-20')).toBe('20 Mar 2026');
    expect(formatDateRange('2026-03-20', '2026-03-22')).toBe(
      '20 Mar 2026 – 22 Mar 2026',
    );
    expect(formatDateRange('2026-03-20', null)).toBe('20 Mar 2026');
    expect(formatDateRange(null, null)).toBe('');

    expect(communicationItemCategoryLabel({category: 'events'})).toBe('Events');
    expect(communicationItemCategoryLabel({category: 'unknown_type'})).toBe(
      'Unknown Type',
    );
    expect(communicationItemDescription(makeItem())).toBe(
      'Aarav was marked absent',
    );
    expect(eventDescription({description: '<b>Holiday</b>  day'})).toBe(
      'Holiday day',
    );
    expect(eventDescription({description: null})).toBe('');
    expect(eventBadgeLabel({event_type: 'exam'})).toBe('exam');

    expect(communicationItemScreen({type: 'notification'})).toBe(
      'Notifications',
    );
    expect(communicationItemScreen({type: 'announcement'})).toBe(
      'Announcements',
    );
  });

  it('resolves channel card statuses, reasons and summary fallbacks', () => {
    const email = CHANNEL_CARDS[1];
    expect(channelCardView(email, undefined)).toMatchObject({
      key: 'email',
      title: 'Email',
      detail: 'Sent to the address on your parent account.',
      statusLabel: 'Checking',
      tone: 'neutral',
    });
    expect(
      channelCardView(email, {email: {available: true, reason: null}}),
    ).toMatchObject({
      statusLabel: 'Available',
      tone: 'success',
      detail: 'Sent to the address on your parent account.',
    });
    expect(
      channelCardView(email, {
        email: {available: false, reason: 'SMTP is not configured'},
      }),
    ).toMatchObject({
      statusLabel: 'Unavailable',
      tone: 'neutral',
      detail: 'SMTP is not configured',
    });
    expect(
      channelCardView(email, {email: {available: true, reason: 'Verified'}}),
    ).toMatchObject({statusLabel: 'Available', detail: 'Verified'});

    expect(
      summaryCardValue(
        {
          total_announcements: 4,
          unread_notifications: 2,
          important_updates: 1,
          upcoming_events: 3,
        },
        'unread_notifications',
      ),
    ).toBe(2);
    expect(summaryCardValue(null, 'total_announcements')).toBe(0);
    expect(summaryCardValue(undefined, 'upcoming_events')).toBe(0);

    expect(communicationMarkAllMessage(0)).toBe(
      'Marked 0 notifications as read',
    );
    expect(communicationMarkAllMessage(1)).toBe(
      'Marked 1 notification as read',
    );
    expect(communicationMarkAllMessage(3)).toBe(
      'Marked 3 notifications as read',
    );
  });
});
