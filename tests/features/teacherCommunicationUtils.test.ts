import type {BroadcastRead} from '@/features/broadcast/types';
import type {TeacherNotificationRecord} from '@/features/notifications/types';
import {
  TEACHER_ACTIVITY_WINDOW_DAYS,
  TEACHER_NOTIFICATIONS_PAGE_SIZE,
  TEACHER_QUICK_ACTIONS,
  TEACHER_RECENT_ACTIVITY_LIMIT,
  TEACHER_RECENT_BROADCASTS_LIMIT,
  TEACHER_RECENT_NOTIFICATIONS_LIMIT,
  TEACHER_SUMMARY_CARDS,
  buildTeacherNotificationsParams,
  recentTeacherActivity,
  recentTeacherBroadcasts,
  teacherActivityCount,
  teacherActivityNote,
  teacherActivityTone,
  teacherBroadcastAudienceLabel,
  teacherBroadcastDestination,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherCategoryIcon,
  teacherCompactDate,
  teacherDraftBroadcasts,
  teacherMessageSnippet,
  teacherPublishedBroadcasts,
  teacherQuickActionDestination,
  teacherQuickActionLabel,
  teacherSummaryDestination,
  teacherSummaryNote,
  teacherSummaryValue,
} from '@/features/communication/utils';

function makeBroadcast(
  overrides: Partial<BroadcastRead> = {},
): BroadcastRead {
  return {
    broadcast_id: 1,
    school_id: 1,
    class_id: null,
    route_id: null,
    scope: 'school',
    role_name: 'Teacher',
    sender_name: 'Ms Rao',
    sender_user_id: 12,
    message: 'School closes early',
    title: 'Early closure',
    publication_status: 'published',
    published_at: null,
    created_at: '2026-12-20T09:00:00Z',
    ...overrides,
  };
}

function makeNotification(
  overrides: Partial<TeacherNotificationRecord> = {},
): TeacherNotificationRecord {
  return {
    notification_id: 51,
    category: 'marks',
    title: 'Marks published',
    message: 'Grade 5 mathematics marks have been published.',
    priority: 'important',
    source_module: 'examination',
    source_type: 'exam',
    source_event_key: null,
    created_at: '2026-12-21T10:00:00Z',
    read_at: null,
    deep_link: null,
    ...overrides,
  };
}

describe('teacher communication utils', () => {
  it('exposes web-parity summary cards and quick actions', () => {
    expect(TEACHER_SUMMARY_CARDS.map(card => [
      card.key,
      card.label,
      card.tone,
      card.note,
      card.target,
      card.icon,
    ])).toEqual([
      [
        'total_broadcasts',
        'Total Broadcasts',
        'blue',
        'Created by you',
        'broadcasts',
        'megaphone',
      ],
      [
        'published_broadcasts',
        'Published Broadcasts',
        'green',
        'Visible to recipients',
        'broadcasts',
        'check',
      ],
      [
        'draft_broadcasts',
        'Draft Broadcasts',
        'amber',
        'Saved for later',
        'broadcasts',
        'file',
      ],
      [
        'notifications_received',
        'Notifications Received',
        'purple',
        'Updates for your account',
        'notifications',
        'bell',
      ],
      [
        'unread_notifications',
        'Unread Notifications',
        'red',
        'Awaiting your review',
        'notifications',
        'bell',
      ],
      [
        'communication_activity',
        'Communication Activity',
        'blue',
        'In the last 30 days',
        'broadcasts',
        'chart',
      ],
    ]);

    expect(TEACHER_QUICK_ACTIONS.map(action => [
      action.key,
      action.label,
      action.tone,
      action.target,
      action.icon,
    ])).toEqual([
      ['create-broadcast', 'Create Broadcast', 'green', 'broadcasts', 'megaphone'],
      ['sent-broadcasts', 'Sent Broadcasts', 'blue', 'broadcasts', 'send'],
      ['notifications', 'Notifications', 'purple', 'notifications', 'bell'],
      ['drafts', 'Drafts', 'amber', 'broadcasts', 'file'],
    ]);

    expect(TEACHER_NOTIFICATIONS_PAGE_SIZE).toBe(100);
    expect(TEACHER_RECENT_BROADCASTS_LIMIT).toBe(5);
    expect(TEACHER_RECENT_NOTIFICATIONS_LIMIT).toBe(5);
    expect(TEACHER_RECENT_ACTIVITY_LIMIT).toBe(4);
    expect(TEACHER_ACTIVITY_WINDOW_DAYS).toBe(30);
  });

  it('maps summary cards, quick actions and rows to native destinations', () => {
    expect(teacherSummaryDestination('total_broadcasts')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {tab: 'sent'},
    });
    expect(teacherSummaryDestination('published_broadcasts')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {tab: 'sent'},
    });
    expect(teacherSummaryDestination('draft_broadcasts')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {tab: 'drafts'},
    });
    expect(teacherSummaryDestination('communication_activity')).toEqual({
      screen: 'TeacherBroadcasts',
    });
    expect(teacherSummaryDestination('notifications_received')).toEqual({
      screen: 'Notifications',
    });
    expect(teacherSummaryDestination('unread_notifications')).toEqual({
      screen: 'Notifications',
    });

    expect(teacherQuickActionDestination('create-broadcast')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {create: true},
    });
    expect(teacherQuickActionDestination('sent-broadcasts')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {tab: 'sent'},
    });
    expect(teacherQuickActionDestination('drafts')).toEqual({
      screen: 'TeacherBroadcasts',
      params: {tab: 'drafts'},
    });
    expect(teacherQuickActionDestination('notifications')).toEqual({
      screen: 'Notifications',
    });

    expect(teacherBroadcastDestination(42)).toEqual({
      screen: 'TeacherBroadcasts',
      params: {broadcast: 42},
    });
  });

  it('builds the teacher notifications query bag', () => {
    expect(buildTeacherNotificationsParams()).toEqual({
      page: 1,
      page_size: 100,
      sort: 'newest',
    });
  });

  it('maps broadcast status labels, tones and audience labels', () => {
    expect(teacherBroadcastStatusTone('published')).toBe('success');
    expect(teacherBroadcastStatusTone('draft')).toBe('warning');
    expect(teacherBroadcastStatusTone('scheduled')).toBe('neutral');
    expect(teacherBroadcastStatusTone(undefined)).toBe('neutral');

    expect(teacherBroadcastStatusLabel('published')).toBe('Published');
    expect(teacherBroadcastStatusLabel('draft')).toBe('Draft');
    expect(teacherBroadcastStatusLabel('scheduled')).toBe('Scheduled');
    expect(teacherBroadcastStatusLabel(undefined)).toBe('Unknown');
    expect(teacherBroadcastStatusLabel('')).toBe('Unknown');

    expect(
      teacherBroadcastAudienceLabel({scope: 'class', class_id: 5}),
    ).toBe('Class #5');
    expect(
      teacherBroadcastAudienceLabel({scope: 'class', class_id: null}),
    ).toBe('Class');
    expect(
      teacherBroadcastAudienceLabel({scope: 'school', class_id: null}),
    ).toBe('School-wide');
    expect(
      teacherBroadcastAudienceLabel({scope: 'route', class_id: null}),
    ).toBe('School-wide');
  });

  it('formats compact dates and message snippets', () => {
    expect(teacherCompactDate('2026-03-15T10:30:00')).toBe(
      '15 Mar, 10:30 AM',
    );
    expect(teacherCompactDate('2026-03-05T00:05:00')).toBe(
      '05 Mar, 12:05 AM',
    );
    expect(teacherCompactDate('2026-03-15T13:05:00')).toBe(
      '15 Mar, 1:05 PM',
    );
    expect(teacherCompactDate('2026-03-15')).toBe('15 Mar, 12:00 AM');
    expect(teacherCompactDate(null)).toBe('—');
    expect(teacherCompactDate('')).toBe('—');
    expect(teacherCompactDate('not-a-date')).toBe('not-a-date');

    expect(
      teacherMessageSnippet('<p>Hello <b>world</b></p>\n  again'),
    ).toBe('Hello world again');
    expect(teacherMessageSnippet('Hello world', 5)).toBe('Hell…');
    expect(teacherMessageSnippet('Hello', 5)).toBe('Hello');
    expect(teacherMessageSnippet(null)).toBe('');
    const long = 'x'.repeat(120);
    expect(teacherMessageSnippet(long)).toHaveLength(98);
    expect(teacherMessageSnippet(long).endsWith('…')).toBe(true);
  });

  it('filters own broadcasts by status and sorts recent ones newest first', () => {
    const broadcasts = [
      makeBroadcast({broadcast_id: 1, publication_status: 'published'}),
      makeBroadcast({broadcast_id: 2, publication_status: 'draft'}),
      makeBroadcast({broadcast_id: 3, publication_status: undefined}),
    ];
    expect(
      teacherPublishedBroadcasts(broadcasts).map(item => item.broadcast_id),
    ).toEqual([1]);
    expect(
      teacherDraftBroadcasts(broadcasts).map(item => item.broadcast_id),
    ).toEqual([2]);

    const recent = recentTeacherBroadcasts(
      [
        makeBroadcast({broadcast_id: 1, created_at: '2026-12-01T09:00:00Z'}),
        makeBroadcast({broadcast_id: 2, created_at: '2026-12-06T09:00:00Z'}),
        makeBroadcast({broadcast_id: 3, created_at: '2026-12-03T09:00:00Z'}),
        makeBroadcast({broadcast_id: 4, created_at: '2026-12-05T09:00:00Z'}),
        makeBroadcast({broadcast_id: 5, created_at: '2026-12-02T09:00:00Z'}),
        makeBroadcast({broadcast_id: 6, created_at: '2026-12-04T09:00:00Z'}),
      ],
      3,
    );
    expect(recent.map(item => item.broadcast_id)).toEqual([2, 4, 6]);
    expect(
      recentTeacherBroadcasts(
        [
          makeBroadcast({broadcast_id: 1, created_at: '2026-12-01T09:00:00Z'}),
          makeBroadcast({broadcast_id: 2, created_at: '2026-12-02T09:00:00Z'}),
          makeBroadcast({broadcast_id: 3, created_at: '2026-12-03T09:00:00Z'}),
          makeBroadcast({broadcast_id: 4, created_at: '2026-12-04T09:00:00Z'}),
          makeBroadcast({broadcast_id: 5, created_at: '2026-12-05T09:00:00Z'}),
          makeBroadcast({broadcast_id: 6, created_at: '2026-12-06T09:00:00Z'}),
        ],
      ).map(item => item.broadcast_id),
    ).toEqual([6, 5, 4, 3, 2]);
  });

  it('maps notification categories to activity tones and icons', () => {
    expect(teacherActivityTone('exams')).toBe('purple');
    expect(teacherActivityTone('marks')).toBe('purple');
    expect(teacherActivityTone('events')).toBe('amber');
    expect(teacherActivityTone('holiday')).toBe('amber');
    expect(teacherActivityTone('gallery')).toBe('amber');
    expect(teacherActivityTone('leave')).toBe('green');
    expect(teacherActivityTone('attendance')).toBe('green');
    expect(teacherActivityTone('general')).toBe('blue');
    expect(teacherActivityTone(null)).toBe('blue');

    expect(teacherCategoryIcon('exam')).toBe('calendar');
    expect(teacherCategoryIcon('timetable')).toBe('calendar');
    expect(teacherCategoryIcon('marks')).toBe('chart');
    expect(teacherCategoryIcon('meeting')).toBe('users');
    expect(teacherCategoryIcon('staff')).toBe('users');
    expect(teacherCategoryIcon('events')).toBe('flag');
    expect(teacherCategoryIcon('quiz')).toBe('flag');
    expect(teacherCategoryIcon('notice')).toBe('info');
    expect(teacherCategoryIcon('general')).toBe('info');
    expect(teacherCategoryIcon('attendance')).toBe('bell');
    expect(teacherCategoryIcon(undefined)).toBe('bell');
  });

  it('counts activity within the last 30 days', () => {
    const now = Date.parse('2026-12-30T10:00:00Z');
    const broadcasts = [
      makeBroadcast({
        broadcast_id: 1,
        created_at: '2026-12-29T09:00:00Z',
        published_at: '2026-12-29T10:00:00Z',
      }),
      makeBroadcast({
        broadcast_id: 2,
        created_at: '2026-11-01T09:00:00Z',
        published_at: null,
      }),
      makeBroadcast({
        broadcast_id: 3,
        created_at: '2026-12-30T09:00:00Z',
        published_at: '2026-12-30T11:00:00Z',
      }),
    ];
    const notifications = [
      makeNotification({
        notification_id: 1,
        created_at: '2026-12-30T09:30:00Z',
      }),
      makeNotification({
        notification_id: 2,
        created_at: '2026-11-15T09:30:00Z',
      }),
      makeNotification({
        notification_id: 3,
        created_at: '',
      }),
    ];
    expect(teacherActivityCount(broadcasts, notifications, now)).toBe(2);
    expect(
      teacherActivityCount(
        broadcasts,
        notifications,
        Date.parse('2026-12-30T09:45:00Z'),
      ),
    ).toBe(2);
  });

  it('merges broadcasts and notifications into recent activity', () => {
    const broadcasts = [
      makeBroadcast({
        broadcast_id: 10,
        title: 'Sports day',
        publication_status: 'published',
        created_at: '2026-12-20T09:00:00Z',
        published_at: '2026-12-20T10:00:00Z',
      }),
      makeBroadcast({
        broadcast_id: 11,
        title: null,
        publication_status: 'draft',
        created_at: '2026-12-24T09:00:00Z',
        published_at: null,
      }),
    ];
    const notifications = [
      makeNotification({
        notification_id: 51,
        category: 'exams',
        title: 'Exam schedule',
        created_at: '2026-12-26T09:00:00Z',
      }),
      makeNotification({
        notification_id: 52,
        category: 'attendance',
        title: 'Attendance alert',
        created_at: '2026-12-22T09:00:00Z',
      }),
      makeNotification({
        notification_id: 53,
        category: 'general',
        title: 'General notice',
        created_at: '2026-12-21T09:00:00Z',
      }),
    ];

    const activity = recentTeacherActivity(broadcasts, notifications);
    expect(activity).toHaveLength(4);
    expect(activity.map(entry => entry.id)).toEqual([
      'notification-51',
      'broadcast-11',
      'notification-52',
      'notification-53',
    ]);
    expect(activity[0]).toMatchObject({
      kind: 'notification',
      sourceId: 51,
      title: 'Notification received',
      subject: 'Exam schedule',
      tone: 'purple',
      icon: 'calendar',
    });
    expect(activity[1]).toMatchObject({
      kind: 'broadcast',
      sourceId: 11,
      title: 'Draft saved',
      subject: 'Untitled broadcast',
      date: '2026-12-24T09:00:00Z',
      tone: 'purple',
      icon: 'file',
    });

    const publishedActivity = recentTeacherActivity([broadcasts[0]], []);
    expect(publishedActivity[0]).toMatchObject({
      id: 'broadcast-10',
      title: 'Broadcast published',
      subject: 'Sports day',
      date: '2026-12-20T10:00:00Z',
      tone: 'green',
      icon: 'check',
    });
    expect(recentTeacherActivity([], [], 2)).toEqual([]);
  });

  it('computes summary values with web loading placeholders', () => {
    const base = {
      totalBroadcasts: 4,
      publishedBroadcasts: 3,
      draftBroadcasts: 1,
      notificationsTotal: 12,
      unreadNotifications: 2,
      activityCount: 5,
      broadcastsLoading: false,
      notificationsLoading: false,
    };
    expect(teacherSummaryValue('total_broadcasts', base)).toBe(4);
    expect(teacherSummaryValue('published_broadcasts', base)).toBe(3);
    expect(teacherSummaryValue('draft_broadcasts', base)).toBe(1);
    expect(teacherSummaryValue('notifications_received', base)).toBe(12);
    expect(teacherSummaryValue('unread_notifications', base)).toBe(2);
    expect(teacherSummaryValue('communication_activity', base)).toBe(5);

    const broadcastsLoading = {...base, broadcastsLoading: true};
    expect(teacherSummaryValue('total_broadcasts', broadcastsLoading)).toBe('—');
    expect(
      teacherSummaryValue('published_broadcasts', broadcastsLoading),
    ).toBe('—');
    expect(teacherSummaryValue('draft_broadcasts', broadcastsLoading)).toBe('—');
    expect(
      teacherSummaryValue('notifications_received', broadcastsLoading),
    ).toBe(12);
    expect(
      teacherSummaryValue('unread_notifications', broadcastsLoading),
    ).toBe(2);
    expect(
      teacherSummaryValue('communication_activity', broadcastsLoading),
    ).toBe('—');

    const notificationsLoading = {...base, notificationsLoading: true};
    expect(
      teacherSummaryValue('notifications_received', notificationsLoading),
    ).toBe('—');
    expect(
      teacherSummaryValue('communication_activity', notificationsLoading),
    ).toBe('—');
    expect(
      teacherSummaryValue('notifications_received', {
        notificationsLoading: false,
        notificationsTotal: null,
      }),
    ).toBe('—');

    // Failed queries without cached data show unavailable placeholders.
    const broadcastsUnavailable = {...base, broadcastsUnavailable: true};
    expect(
      teacherSummaryValue('total_broadcasts', broadcastsUnavailable),
    ).toBe('—');
    expect(
      teacherSummaryValue('published_broadcasts', broadcastsUnavailable),
    ).toBe('—');
    expect(
      teacherSummaryValue('draft_broadcasts', broadcastsUnavailable),
    ).toBe('—');
    expect(
      teacherSummaryValue('notifications_received', broadcastsUnavailable),
    ).toBe(12);
    expect(
      teacherSummaryValue('communication_activity', broadcastsUnavailable),
    ).toBe('—');

    const notificationsUnavailable = {
      ...base,
      notificationsUnavailable: true,
    };
    expect(
      teacherSummaryValue(
        'notifications_received',
        notificationsUnavailable,
      ),
    ).toBe('—');
    expect(
      teacherSummaryValue('unread_notifications', notificationsUnavailable),
    ).toBe(2);
    expect(
      teacherSummaryValue('communication_activity', notificationsUnavailable),
    ).toBe('—');

    expect(
      teacherSummaryValue('unread_notifications', {
        ...base,
        unreadCountLoading: true,
      }),
    ).toBe('—');
    expect(
      teacherSummaryValue('unread_notifications', {
        ...base,
        unreadCountUnavailable: true,
      }),
    ).toBe('—');

    expect(teacherSummaryValue('unread_notifications', {})).toBe(0);
    expect(teacherSummaryValue('total_broadcasts', {})).toBe(0);
    expect(teacherSummaryValue('communication_activity', {})).toBe(0);
  });

  it('formats activity notes and quick action labels', () => {
    expect(teacherActivityNote(99)).toBe('In the last 30 days');
    expect(teacherActivityNote(100)).toBe('In the last 30 days (may be more)');
    expect(
      teacherSummaryNote(TEACHER_SUMMARY_CARDS[5], 100),
    ).toBe('In the last 30 days (may be more)');
    expect(teacherSummaryNote(TEACHER_SUMMARY_CARDS[0], 100)).toBe(
      'Created by you',
    );

    expect(teacherQuickActionLabel('create-broadcast')).toBe(
      'Create Broadcast',
    );
    expect(teacherQuickActionLabel('sent-broadcasts')).toBe('Sent Broadcasts');
    expect(
      teacherQuickActionLabel('notifications', {unreadCount: 3}),
    ).toBe('Notifications (3)');
    expect(teacherQuickActionLabel('notifications')).toBe('Notifications (0)');
    expect(
      teacherQuickActionLabel('notifications', {unreadCount: null}),
    ).toBe('Notifications (—)');
    expect(teacherQuickActionLabel('drafts', {draftCount: 2})).toBe(
      'Drafts (2)',
    );
    expect(teacherQuickActionLabel('drafts')).toBe('Drafts (0)');
    expect(teacherQuickActionLabel('drafts', {draftCount: null})).toBe(
      'Drafts (—)',
    );
  });
});
