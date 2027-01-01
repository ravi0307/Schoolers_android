import type {BroadcastRead} from '@/features/broadcast/types';
import {
  TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE,
  TEACHER_BROADCAST_ATTACHMENT_UPLOAD_NOTE,
  TEACHER_BROADCAST_AUDIENCE_FILTER_OPTIONS,
  TEACHER_BROADCAST_CATEGORIES,
  TEACHER_BROADCAST_CATEGORY_OPTIONS,
  TEACHER_BROADCAST_DEFAULT_FILTERS,
  TEACHER_BROADCAST_DEFAULT_SORT,
  TEACHER_BROADCAST_DELIVERY_NOTE,
  TEACHER_BROADCAST_EMPTY_MESSAGE,
  TEACHER_BROADCAST_MAX_TITLE_LENGTH,
  TEACHER_BROADCAST_PAGE_SIZE,
  TEACHER_BROADCAST_PAGE_SIZE_OPTIONS,
  TEACHER_BROADCAST_PERMISSION_NOTE,
  TEACHER_BROADCAST_PRIORITY_OPTIONS,
  TEACHER_BROADCAST_PUBLISH_NOTE,
  TEACHER_BROADCAST_RECIPIENT_NOTE,
  TEACHER_BROADCAST_RICH_TEXT_NOTE,
  TEACHER_BROADCAST_STATUS_FILTER_OPTIONS,
  buildTeacherBroadcastCreatePayload,
  buildTeacherBroadcastPublishPayload,
  buildTeacherBroadcastUpdatePayload,
  emptyTeacherBroadcastDraft,
  filterTeacherBroadcasts,
  isOwnBroadcastDraft,
  isTeacherBroadcastDraftDirty,
  teacherAllowedClassIds,
  teacherAssignedClasses,
  teacherBroadcastAudienceLabel,
  teacherBroadcastCategoryIcon,
  teacherBroadcastCategoryLabel,
  teacherBroadcastCategoryOptions,
  teacherBroadcastCounts,
  teacherBroadcastDateParts,
  teacherBroadcastDraftAudienceLabel,
  teacherBroadcastDraftScopeLabel,
  teacherBroadcastEmptyState,
  teacherBroadcastFileSize,
  teacherBroadcastFiltersKey,
  teacherBroadcastHasActiveFilters,
  teacherBroadcastKpis,
  teacherBroadcastMessageStats,
  teacherBroadcastPlainMessage,
  teacherBroadcastScopeLabel,
  teacherBroadcastSnippet,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherBroadcastTabItems,
  teacherBroadcastTabs,
  teacherBroadcastTitle,
  teacherBroadcastToDraft,
  teacherCanSchoolBroadcast,
  teacherClassLabel,
  toggleTeacherBroadcastSort,
  validateTeacherBroadcastDraft,
} from '@/features/broadcast/teacherUtils';

const CLASSES = [
  {class_id: 6, name: 'Grade 6 - A'},
  {class_id: 7, name: '  '},
  {class_id: 8, name: null},
];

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
    category: 'general',
    priority: 'normal',
    publication_status: 'published',
    published_at: null,
    created_at: '2026-12-20T09:00:00',
    attachments: [],
    ...overrides,
  };
}

describe('teacher broadcast utils', () => {
  it('exposes web-parity configuration and copy', () => {
    expect(TEACHER_BROADCAST_PAGE_SIZE).toBe(10);
    expect(TEACHER_BROADCAST_PAGE_SIZE_OPTIONS).toEqual([10, 25, 50]);
    expect(TEACHER_BROADCAST_MAX_TITLE_LENGTH).toBe(200);
    expect(TEACHER_BROADCAST_CATEGORIES).toEqual([
      'general',
      'academic',
      'events',
      'holidays',
      'transport',
      'administration',
    ]);
    expect(TEACHER_BROADCAST_CATEGORY_OPTIONS.map(option => option.label)).toEqual(
      ['General', 'Academic', 'Events', 'Holidays', 'Transport', 'Administration'],
    );
    expect(TEACHER_BROADCAST_PRIORITY_OPTIONS).toEqual([
      {value: 'normal', label: 'Normal'},
      {value: 'important', label: 'Important'},
      {value: 'urgent', label: 'Urgent'},
    ]);
    expect(TEACHER_BROADCAST_AUDIENCE_FILTER_OPTIONS).toEqual([
      {value: 'all', label: 'All Audiences'},
      {value: 'school', label: 'School-wide'},
      {value: 'class', label: 'Class'},
      {value: 'route', label: 'Transport route'},
      {value: 'pilot', label: 'Pilot group'},
    ]);
    expect(TEACHER_BROADCAST_STATUS_FILTER_OPTIONS).toEqual([
      {value: 'all', label: 'All Status'},
      {value: 'draft', label: 'Draft'},
      {value: 'published', label: 'Published'},
      {value: 'expired', label: 'Expired'},
      {value: 'archived', label: 'Archived'},
    ]);
    expect(TEACHER_BROADCAST_DEFAULT_FILTERS).toEqual({
      search: '',
      audience: 'all',
      category: 'all',
      status: 'all',
      dateFrom: '',
      dateTo: '',
    });
    expect(TEACHER_BROADCAST_DEFAULT_SORT).toEqual({
      key: 'created_at',
      dir: 'desc',
    });

    expect(TEACHER_BROADCAST_PUBLISH_NOTE).toBe(
      'Recipient totals are not provided by the broadcast service.',
    );
    expect(TEACHER_BROADCAST_PERMISSION_NOTE).toBe(
      'Your sender name is attached by the server. Only audiences authorized for your account can be selected.',
    );
    expect(TEACHER_BROADCAST_RECIPIENT_NOTE).toBe(
      'Recipient counts are not recorded for broadcasts.',
    );
    expect(TEACHER_BROADCAST_DELIVERY_NOTE).toContain('not recorded');
    expect(TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE).toContain(
      'not available in the Android app',
    );
    expect(TEACHER_BROADCAST_ATTACHMENT_UPLOAD_NOTE).toContain('web portal');
    expect(TEACHER_BROADCAST_RICH_TEXT_NOTE).toContain('plain text');
    expect(TEACHER_BROADCAST_EMPTY_MESSAGE).toBe(
      'This broadcast has no message.',
    );
  });

  it('maps status labels and badge tones', () => {
    expect(teacherBroadcastStatusLabel('published')).toBe('Published');
    expect(teacherBroadcastStatusLabel('draft')).toBe('Draft');
    expect(teacherBroadcastStatusLabel('expired')).toBe('Expired');
    expect(teacherBroadcastStatusLabel('archived')).toBe('Archived');
    expect(teacherBroadcastStatusLabel('scheduled')).toBe('Unknown');
    expect(teacherBroadcastStatusLabel(undefined)).toBe('Unknown');

    expect(teacherBroadcastStatusTone('published')).toBe('success');
    expect(teacherBroadcastStatusTone('draft')).toBe('warning');
    expect(teacherBroadcastStatusTone('expired')).toBe('danger');
    expect(teacherBroadcastStatusTone('archived')).toBe('neutral');
    expect(teacherBroadcastStatusTone(undefined)).toBe('neutral');
  });

  it('formats categories, icons, scopes and class labels', () => {
    expect(teacherBroadcastCategoryLabel('general')).toBe('General');
    expect(teacherBroadcastCategoryLabel('administration')).toBe(
      'Administration',
    );
    expect(teacherBroadcastCategoryLabel('school_event')).toBe('School Event');
    expect(teacherBroadcastCategoryLabel(null)).toBe('General');

    expect(teacherBroadcastCategoryIcon('academic')).toBe('book');
    expect(teacherBroadcastCategoryIcon('events')).toBe('calendar');
    expect(teacherBroadcastCategoryIcon('holiday')).toBe('calendar');
    expect(teacherBroadcastCategoryIcon('transport')).toBe('bus');
    expect(teacherBroadcastCategoryIcon('administration')).toBe('info');
    expect(teacherBroadcastCategoryIcon('general')).toBe('file');
    expect(teacherBroadcastCategoryIcon('other')).toBe('bell');
    expect(teacherBroadcastCategoryIcon(null)).toBe('bell');

    expect(teacherBroadcastScopeLabel('school')).toBe('Entire school');
    expect(teacherBroadcastScopeLabel('class')).toBe('Class');
    expect(teacherBroadcastScopeLabel('route')).toBe('Transport route');
    expect(teacherBroadcastScopeLabel('pilot')).toBe('Pilot group');
    expect(teacherBroadcastScopeLabel('other')).toBe('Unknown audience');
    expect(teacherBroadcastScopeLabel(null)).toBe('Unknown audience');

    expect(teacherClassLabel(6, CLASSES)).toBe('Grade 6 - A');
    expect(teacherClassLabel(7, CLASSES)).toBe('Class #7');
    expect(teacherClassLabel(8, CLASSES)).toBe('Class #8');
    expect(teacherClassLabel(99, CLASSES)).toBe('Class #99');
    expect(teacherClassLabel('6', CLASSES)).toBe('Grade 6 - A');
    expect(teacherClassLabel(null, CLASSES)).toBe('Class');
    expect(teacherClassLabel('', CLASSES)).toBe('Class');

    expect(
      teacherBroadcastAudienceLabel(
        {scope: 'class', class_id: 6},
        CLASSES,
      ),
    ).toBe('Grade 6 - A');
    expect(
      teacherBroadcastAudienceLabel({scope: 'class', class_id: 99}, CLASSES),
    ).toBe('Class #99');
    expect(
      teacherBroadcastAudienceLabel({scope: 'school', class_id: null}),
    ).toBe('Entire school');
    expect(
      teacherBroadcastAudienceLabel({scope: 'route', class_id: null}),
    ).toBe('Transport route');
  });

  it('formats draft audience labels and title/message helpers', () => {
    expect(teacherBroadcastDraftScopeLabel('class')).toBe('Classes / Sections');
    expect(teacherBroadcastDraftScopeLabel('school')).toBe('Whole School');
    expect(
      teacherBroadcastDraftAudienceLabel(
        {scope: 'class', classId: '6'},
        CLASSES,
      ),
    ).toBe('Grade 6 - A');
    expect(
      teacherBroadcastDraftAudienceLabel(
        {scope: 'class', classId: ''},
        CLASSES,
      ),
    ).toBe('Class');
    expect(
      teacherBroadcastDraftAudienceLabel({scope: 'school', classId: ''}),
    ).toBe('Entire school (authorized audience)');

    expect(teacherBroadcastTitle({title: 'Sports day'})).toBe('Sports day');
    expect(teacherBroadcastTitle({title: null})).toBe('Untitled broadcast');
    expect(teacherBroadcastTitle({title: ''})).toBe('Untitled broadcast');

    expect(teacherBroadcastPlainMessage('<p>Hello <b>world</b></p>')).toBe(
      'Hello world',
    );
    expect(teacherBroadcastPlainMessage(null)).toBe('');
    expect(
      teacherBroadcastSnippet('<p>Hello <b>world</b> again</p>'),
    ).toBe('Hello world again');
    expect(teacherBroadcastSnippet('Hello world', 5)).toBe('Hell…');
    expect(teacherBroadcastSnippet('Hello', 5)).toBe('Hello');
    expect(teacherBroadcastSnippet('anything', 0)).toBe('');
    const long = 'x'.repeat(90);
    expect(teacherBroadcastSnippet(long)).toHaveLength(70);
    expect(teacherBroadcastSnippet(long).endsWith('…')).toBe(true);

    expect(teacherBroadcastMessageStats('Hello brave new world')).toEqual({
      plain: 'Hello brave new world',
      words: 4,
      characters: 21,
    });
    expect(teacherBroadcastMessageStats('   ')).toEqual({
      plain: '',
      words: 0,
      characters: 0,
    });
    expect(teacherBroadcastMessageStats(null)).toEqual({
      plain: '',
      words: 0,
      characters: 0,
    });
    // The native editor stores plain text; HTML-like content is preserved.
    expect(teacherBroadcastMessageStats('<worksheet>')).toEqual({
      plain: '<worksheet>',
      words: 1,
      characters: 11,
    });
  });

  it('formats date parts and attachment sizes', () => {
    expect(teacherBroadcastDateParts('2026-12-30T09:05:00')).toEqual({
      date: '30 Dec 2026',
      time: '9:05 AM',
    });
    expect(teacherBroadcastDateParts('2026-12-30')).toEqual({
      date: '30 Dec 2026',
      time: '12:00 AM',
    });
    expect(teacherBroadcastDateParts(null)).toEqual({date: '—', time: ''});
    expect(teacherBroadcastDateParts('not-a-date')).toEqual({
      date: 'not-a-date',
      time: '',
    });

    expect(teacherBroadcastFileSize(0)).toBe('1 KB');
    expect(teacherBroadcastFileSize(512)).toBe('1 KB');
    expect(teacherBroadcastFileSize(2048)).toBe('2 KB');
    expect(teacherBroadcastFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
    expect(teacherBroadcastFileSize(null)).toBe('');
  });

  it('computes counts, KPIs and tab counts', () => {
    const own = [
      makeBroadcast({broadcast_id: 1, publication_status: 'published'}),
      makeBroadcast({broadcast_id: 2, publication_status: 'draft'}),
      makeBroadcast({broadcast_id: 3, publication_status: 'draft'}),
      makeBroadcast({broadcast_id: 4, publication_status: 'expired'}),
      makeBroadcast({broadcast_id: 5, publication_status: 'archived'}),
      makeBroadcast({broadcast_id: 6, publication_status: undefined}),
    ];
    const received = [
      makeBroadcast({broadcast_id: 7, sender_user_id: 99}),
      makeBroadcast({broadcast_id: 8, sender_user_id: 100}),
    ];
    const counts = teacherBroadcastCounts(own);
    expect(counts).toEqual({
      total: 6,
      published: 1,
      drafts: 2,
      expired: 1,
      archived: 1,
    });

    expect(teacherBroadcastKpis(counts).map(kpi => [kpi.key, kpi.value])).toEqual(
      [
        ['total', 6],
        ['published', 1],
        ['drafts', 2],
        ['expired', 1],
        ['archived', 1],
      ],
    );
    expect(
      teacherBroadcastKpis(counts, true).every(kpi => kpi.value === '—'),
    ).toBe(true);

    expect(teacherBroadcastTabs(own, received)).toEqual([
      {key: 'sent', label: 'Sent Broadcasts', count: 4},
      {key: 'drafts', label: 'Draft Broadcasts', count: 2},
      {key: 'received', label: 'Received Broadcasts', count: 2},
    ]);
    expect(
      teacherBroadcastTabs(own, received, true).map(tab => tab.count),
    ).toEqual(['—', '—', '—']);
  });

  it('selects tab items using the signed-in user', () => {
    const user = {userId: 12, displayName: 'Ms Rao'};
    const items = [
      makeBroadcast({
        broadcast_id: 1,
        sender_user_id: 12,
        publication_status: 'published',
      }),
      makeBroadcast({
        broadcast_id: 2,
        sender_user_id: 12,
        publication_status: 'draft',
      }),
      makeBroadcast({
        broadcast_id: 3,
        sender_user_id: 99,
        publication_status: 'draft',
      }),
      makeBroadcast({
        broadcast_id: 4,
        sender_user_id: null,
        sender_name: 'Ms Rao',
        publication_status: undefined,
      }),
    ];

    expect(
      teacherBroadcastTabItems(items, 'sent', user).map(item => item.broadcast_id),
    ).toEqual([1, 4]);
    expect(
      teacherBroadcastTabItems(items, 'drafts', user).map(
        item => item.broadcast_id,
      ),
    ).toEqual([2]);
    expect(
      teacherBroadcastTabItems(items, 'received', user).map(
        item => item.broadcast_id,
      ),
    ).toEqual([3]);
    expect(
      isOwnBroadcastDraft(items[1], user),
    ).toBe(true);
    expect(isOwnBroadcastDraft(items[0], user)).toBe(false);
    expect(isOwnBroadcastDraft(items[2], user)).toBe(false);
  });

  it('builds sorted unique category options and filter helpers', () => {
    const items = [
      makeBroadcast({broadcast_id: 1, category: 'zebra'}),
      makeBroadcast({broadcast_id: 2, category: 'academic'}),
      makeBroadcast({broadcast_id: 3, category: 'events'}),
      makeBroadcast({broadcast_id: 4, category: undefined}),
    ];
    expect(teacherBroadcastCategoryOptions(items)).toEqual([
      {value: 'academic', label: 'Academic'},
      {value: 'administration', label: 'Administration'},
      {value: 'events', label: 'Events'},
      {value: 'general', label: 'General'},
      {value: 'holidays', label: 'Holidays'},
      {value: 'transport', label: 'Transport'},
      {value: 'zebra', label: 'Zebra'},
    ]);

    expect(
      teacherBroadcastFiltersKey('sent', TEACHER_BROADCAST_DEFAULT_FILTERS),
    ).toBe('sent||all|all|all||');
    expect(
      teacherBroadcastHasActiveFilters(TEACHER_BROADCAST_DEFAULT_FILTERS),
    ).toBe(false);
    expect(
      teacherBroadcastHasActiveFilters({
        ...TEACHER_BROADCAST_DEFAULT_FILTERS,
        search: 'trip',
      }),
    ).toBe(true);
  });

  it('filters immediately by search, audience, category, status and dates', () => {
    const items = [
      makeBroadcast({
        broadcast_id: 1,
        title: 'Sports day',
        message: '<p>Wear <b>house colours</b></p>',
        sender_name: 'Ms Rao',
        scope: 'school',
        category: 'events',
        publication_status: 'published',
        created_at: '2026-12-10T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 2,
        title: 'Class trip',
        message: 'Permission slip due Friday',
        sender_name: 'Mr Das',
        scope: 'class',
        class_id: 6,
        category: 'academic',
        publication_status: 'draft',
        created_at: '2026-12-15T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 3,
        title: null,
        message: '',
        sender_name: 'Ms Rao',
        scope: 'route',
        category: 'transport',
        publication_status: 'archived',
        created_at: '2026-12-20T09:00:00',
      }),
    ];

    const filter = (overrides: Partial<typeof TEACHER_BROADCAST_DEFAULT_FILTERS>) =>
      filterTeacherBroadcasts(
        items,
        {...TEACHER_BROADCAST_DEFAULT_FILTERS, ...overrides},
        TEACHER_BROADCAST_DEFAULT_SORT,
      ).map(item => item.broadcast_id);

    expect(filter({})).toEqual([3, 2, 1]);
    expect(filter({search: '  colours '})).toEqual([1]);
    expect(filter({search: 'ms rao'})).toEqual([3, 1]);
    expect(filter({search: 'das'})).toEqual([2]);
    expect(filter({audience: 'class'})).toEqual([2]);
    expect(filter({category: 'transport'})).toEqual([3]);
    expect(filter({status: 'draft'})).toEqual([2]);
    expect(filter({dateFrom: '2026-12-15'})).toEqual([3, 2]);
    expect(filter({dateTo: '2026-12-15'})).toEqual([2, 1]);
    expect(filter({dateFrom: '2026-12-11', dateTo: '2026-12-19'})).toEqual([
      2,
    ]);
    expect(filter({search: 'missing'})).toEqual([]);
  });

  it('sorts by created or published date with web toggle rules', () => {
    const items = [
      makeBroadcast({
        broadcast_id: 1,
        created_at: '2026-12-01T09:00:00',
        published_at: '2026-12-05T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 2,
        created_at: '2026-12-03T09:00:00',
        published_at: null,
      }),
      makeBroadcast({
        broadcast_id: 3,
        created_at: '2026-12-02T09:00:00',
        published_at: '2026-12-10T09:00:00',
      }),
    ];
    const sort = (key: 'created_at' | 'published_at', dir: 'asc' | 'desc') =>
      filterTeacherBroadcasts(
        items,
        TEACHER_BROADCAST_DEFAULT_FILTERS,
        {key, dir},
      ).map(item => item.broadcast_id);

    expect(sort('created_at', 'desc')).toEqual([2, 3, 1]);
    expect(sort('created_at', 'asc')).toEqual([1, 3, 2]);
    expect(sort('published_at', 'desc')).toEqual([3, 1, 2]);
    expect(sort('published_at', 'asc')).toEqual([2, 1, 3]);

    expect(
      toggleTeacherBroadcastSort(
        {key: 'created_at', dir: 'desc'},
        'created_at',
      ),
    ).toEqual({key: 'created_at', dir: 'asc'});
    expect(
      toggleTeacherBroadcastSort(
        {key: 'created_at', dir: 'asc'},
        'created_at',
      ),
    ).toEqual({key: 'created_at', dir: 'desc'});
    expect(
      toggleTeacherBroadcastSort(
        {key: 'created_at', dir: 'asc'},
        'published_at',
      ),
    ).toEqual({key: 'published_at', dir: 'desc'});
  });

  it('resolves allowed classes and school broadcast permission', () => {
    const responsibilities = {
      class_teacher_classes: [{class_id: 6}, {class_id: 7}],
      subject_assignments: [{class_id: 7}, {class_id: 8}],
      permissions: ['school_broadcast'],
    };
    expect(teacherAllowedClassIds(responsibilities)).toEqual([6, 7, 8]);
    expect(
      teacherAssignedClasses(CLASSES, teacherAllowedClassIds(responsibilities)).map(
        item => item.class_id,
      ),
    ).toEqual([6, 7, 8]);
    expect(teacherCanSchoolBroadcast(responsibilities)).toBe(true);
    expect(teacherCanSchoolBroadcast({permissions: []})).toBe(false);
    expect(teacherAllowedClassIds(null)).toEqual([]);
    expect(teacherAllowedClassIds({class_teacher_classes: [{}]})).toEqual([]);
    expect(teacherCanSchoolBroadcast(null)).toBe(false);
  });

  it('creates fresh drafts and converts existing broadcasts', () => {
    expect(emptyTeacherBroadcastDraft(true)).toEqual({
      title: '',
      message: '',
      category: 'general',
      priority: 'normal',
      scope: 'school',
      classId: '',
    });
    expect(emptyTeacherBroadcastDraft(false)).toEqual({
      title: '',
      message: '',
      category: 'general',
      priority: 'normal',
      scope: 'class',
      classId: '',
    });

    expect(
      teacherBroadcastToDraft(
        makeBroadcast({
          title: null,
          message: '<p>Line one</p><p>Line two</p>',
          category: undefined,
          priority: undefined,
          scope: 'class',
          class_id: 6,
        }),
      ),
    ).toEqual({
      title: '',
      message: 'Line one\nLine two',
      category: 'general',
      priority: 'normal',
      scope: 'class',
      classId: '6',
    });
    expect(
      teacherBroadcastToDraft(makeBroadcast({scope: 'school', class_id: null}))
        .classId,
    ).toBe('');
  });

  it('validates with the exact web error messages', () => {
    const draft = {
      title: 'Notice',
      message: 'Hello',
      category: 'general',
      priority: 'normal',
      scope: 'class' as const,
      classId: '6',
    };
    const context = {classes: CLASSES, canSchoolBroadcast: true};
    expect(validateTeacherBroadcastDraft(draft, context)).toEqual({});
    expect(
      validateTeacherBroadcastDraft({...draft, title: '   '}, context),
    ).toEqual({title: 'Enter an announcement title.'});
    expect(
      validateTeacherBroadcastDraft(
        {...draft, title: 'x'.repeat(201)},
        context,
      ),
    ).toEqual({title: 'The title must be 200 characters or fewer.'});
    expect(
      validateTeacherBroadcastDraft(
        {...draft, title: 'x'.repeat(200)},
        context,
      ),
    ).toEqual({});
    expect(
      validateTeacherBroadcastDraft({...draft, message: '   '}, context),
    ).toEqual({message: 'Enter a message for your audience.'});
    expect(
      validateTeacherBroadcastDraft(
        {...draft, message: '<worksheet>'},
        context,
      ),
    ).toEqual({});
    expect(
      validateTeacherBroadcastDraft({...draft, classId: ''}, context),
    ).toEqual({classId: 'Choose a class that you are assigned to.'});
    expect(
      validateTeacherBroadcastDraft({...draft, classId: '99'}, context),
    ).toEqual({classId: 'Choose a class that you are assigned to.'});
    expect(
      validateTeacherBroadcastDraft(
        {...draft, scope: 'school'},
        {classes: CLASSES, canSchoolBroadcast: false},
      ),
    ).toEqual({
      scope: 'You need school broadcast permission to use this audience.',
    });
    expect(
      validateTeacherBroadcastDraft(
        {...draft, scope: 'school'},
        {classes: CLASSES, canSchoolBroadcast: true},
      ),
    ).toEqual({});
  });

  it('detects dirty drafts and builds web-parity payloads', () => {
    const initial = emptyTeacherBroadcastDraft(false);
    expect(isTeacherBroadcastDraftDirty(initial, initial)).toBe(false);
    expect(isTeacherBroadcastDraftDirty({...initial, title: 'x'}, initial)).toBe(
      true,
    );
    expect(
      isTeacherBroadcastDraftDirty({...initial, category: 'events'}, initial),
    ).toBe(true);
    expect(
      isTeacherBroadcastDraftDirty({...initial, priority: 'urgent'}, initial),
    ).toBe(true);
    expect(isTeacherBroadcastDraftDirty({...initial, scope: 'school'}, initial)).toBe(
      true,
    );
    expect(isTeacherBroadcastDraftDirty({...initial, classId: '6'}, initial)).toBe(
      true,
    );
    expect(isTeacherBroadcastDraftDirty({...initial, message: 'hi'}, initial)).toBe(
      true,
    );

    const classDraft = {
      title: '  Sports day  ',
      message: '  Wear house colours  ',
      category: 'events',
      priority: 'important',
      scope: 'class' as const,
      classId: '6',
    };
    expect(buildTeacherBroadcastCreatePayload(classDraft, 'draft')).toEqual({
      scope: 'class',
      class_id: 6,
      message: 'Wear house colours',
      title: 'Sports day',
      description: 'Wear house colours',
      category: 'events',
      priority: 'important',
      publication_status: 'draft',
    });
    expect(
      buildTeacherBroadcastCreatePayload(
        {...classDraft, scope: 'school', classId: '6'},
        'published',
      ),
    ).toEqual({
      scope: 'school',
      class_id: null,
      message: 'Wear house colours',
      title: 'Sports day',
      description: 'Wear house colours',
      category: 'events',
      priority: 'important',
      publication_status: 'published',
    });

    expect(buildTeacherBroadcastUpdatePayload(classDraft)).toEqual({
      title: 'Sports day',
      message: 'Wear house colours',
      description: 'Wear house colours',
      category: 'events',
      priority: 'important',
    });
    expect(buildTeacherBroadcastPublishPayload()).toEqual({
      publication_status: 'published',
    });
  });

  it('returns web-parity empty states for each tab', () => {
    expect(teacherBroadcastEmptyState('sent')).toEqual({
      title: 'No broadcasts found',
      description:
        'Broadcasts that match your permissions and filters will appear here.',
      showCreate: true,
    });
    expect(teacherBroadcastEmptyState('drafts')).toEqual({
      title: 'No drafts',
      description: 'Save an announcement as a draft to continue it later.',
      showCreate: true,
    });
    expect(teacherBroadcastEmptyState('received')).toEqual({
      title: 'No received broadcasts',
      description:
        'Broadcasts that match your permissions and filters will appear here.',
      showCreate: false,
    });
  });
});
