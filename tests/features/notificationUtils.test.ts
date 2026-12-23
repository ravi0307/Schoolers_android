import {
  EMPTY_NOTIFICATION_FILTERS,
  PARENT_NOTIFICATION_CATEGORIES,
  TEACHER_NOTIFICATION_CATEGORIES,
  applyNotificationFilterValues,
  buildNotificationParams,
  markAllReadMessage,
  notificationContext,
  notificationFilterSections,
  notificationFilterValues,
  notificationModuleLabel,
} from '@/features/notifications/utils';

describe('notification utils', () => {
  it('builds query params and strips blank filters', () => {
    expect(buildNotificationParams(EMPTY_NOTIFICATION_FILTERS, 1)).toEqual({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
    expect(
      buildNotificationParams(
        {
          search: 'trip',
          category: 'transport',
          priority: 'important',
          read_status: 'read',
          sort: 'oldest',
        },
        3,
      ),
    ).toEqual({
      search: 'trip',
      category: 'transport',
      priority: 'important',
      read_status: 'read',
      sort: 'oldest',
      page: 3,
      page_size: 10,
    });
  });

  it('round-trips filter sheet values', () => {
    const filters = {
      search: '',
      category: 'attendance',
      priority: 'urgent',
      read_status: 'unread',
      sort: 'oldest',
    };
    const values = notificationFilterValues(filters);
    expect(values).toEqual({
      category: ['attendance'],
      priority: ['urgent'],
      read_status: ['unread'],
      sort: ['oldest'],
    });
    expect(applyNotificationFilterValues(values, EMPTY_NOTIFICATION_FILTERS)).toEqual(
      filters,
    );
    expect(
      applyNotificationFilterValues(
        {category: [], priority: [], read_status: [], sort: []},
        filters,
      ),
    ).toEqual({...EMPTY_NOTIFICATION_FILTERS, sort: 'newest'});
  });

  it('offers category, priority, status and sort sections', () => {
    const parentSections = notificationFilterSections(
      PARENT_NOTIFICATION_CATEGORIES,
    );
    expect(parentSections.map(section => section.key)).toEqual([
      'category',
      'priority',
      'read_status',
      'sort',
    ]);
    expect(parentSections[0].options.map(option => option.value)).toEqual([
      'attendance',
      'transport',
      'academics',
      'leave',
      'gallery',
      'fees',
      'general',
      'announcement',
      'events',
    ]);
    const teacherSections = notificationFilterSections(
      TEACHER_NOTIFICATION_CATEGORIES,
    );
    expect(teacherSections[0].options).toEqual([
      {label: 'Attendance', value: 'attendance'},
      {label: 'Marks', value: 'marks'},
      {label: 'Gallery', value: 'gallery'},
    ]);
  });

  it('formats the mark-all message with pluralisation', () => {
    expect(markAllReadMessage(0)).toBe('Marked 0 notifications as read');
    expect(markAllReadMessage(1)).toBe('Marked 1 notification as read');
    expect(markAllReadMessage(5)).toBe('Marked 5 notifications as read');
  });

  it('labels the source module', () => {
    expect(notificationModuleLabel({source_module: 'fee_module'})).toBe(
      'Fee Module',
    );
    expect(
      notificationModuleLabel({source_module: '', source_type: 'attendance'}),
    ).toBe('Attendance');
    expect(notificationModuleLabel({source_module: '', source_type: null})).toBe(
      'General',
    );
  });

  it('derives source-context rows from source_event_key', () => {
    expect(
      notificationContext({
        source_event_key: 'attendance:55:2026-03-15:present',
      }),
    ).toEqual([
      {label: 'Attendance date', value: '15 Mar 2026'},
      {label: 'Status', value: 'Present'},
    ]);

    expect(
      notificationContext({
        source_event_key: 'transport:4:student:delivered:2026-03-15',
      }),
    ).toEqual([
      {label: 'Route', value: '#4'},
      {label: 'Outcome', value: 'Delivered'},
      {label: 'Recorded', value: '15 Mar 2026'},
    ]);

    expect(
      notificationContext({
        source_event_key: 'trip:9:bus:completed:2026-03-15',
      }),
    ).toEqual([
      {label: 'Trip', value: '#9'},
      {label: 'Journey', value: 'Completed'},
      {label: 'Outcome', value: '2026-03-15'},
    ]);

    expect(
      notificationContext({
        source_event_key: 'exam:12:student:88:session:3:published',
      }),
    ).toEqual([
      {label: 'Examination', value: '#12'},
      {label: 'Academic session', value: '#3'},
      {label: 'Publication', value: 'Published'},
    ]);

    expect(
      notificationContext({source_event_key: 'leave:21:approved'}),
    ).toEqual([
      {label: 'Leave request', value: '#21'},
      {label: 'Decision', value: 'Approved'},
    ]);

    expect(
      notificationContext({source_event_key: 'media:8:published'}),
    ).toEqual([
      {label: 'Album', value: '#8'},
      {label: 'Status', value: 'Published'},
    ]);

    expect(
      notificationContext({source_event_key: 'broadcast:3:acknowledged'}),
    ).toEqual([
      {label: 'Announcement', value: '#3'},
      {label: 'Action', value: 'Acknowledged'},
    ]);

    expect(
      notificationContext({source_event_key: 'custom:alpha:beta'}),
    ).toEqual([{label: 'Reference', value: 'alpha:beta'}]);

    expect(notificationContext({source_event_key: null, source_type: null})).toEqual(
      [],
    );
    expect(
      notificationContext({source_event_key: '', source_type: 'attendance'}),
    ).toEqual([{label: 'Event', value: 'Attendance'}]);
  });
});
