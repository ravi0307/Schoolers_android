import {
  EMPTY_BROADCAST_DRAFT,
  EMPTY_BROADCAST_FILTERS,
  allowedBroadcastScopes,
  audienceOptionLabel,
  broadcastAudienceOptions,
  broadcastPreview,
  broadcastRoleName,
  broadcastScopeLabel,
  broadcastSenderName,
  broadcastTitle,
  broadcastToDraft,
  buildBroadcastCreatePayload,
  buildBroadcastUpdatePayload,
  canManageBroadcast,
  filterBroadcasts,
  formatBroadcastDate,
  isBroadcastDraftDirty,
  isOwnBroadcast,
  recentBroadcastCount,
  richTextToPlainText,
  splitBroadcastsByAuthor,
  validateBroadcastDateRange,
  validateBroadcastDraft,
} from '@/features/broadcast/utils';
import type {
  BroadcastActor,
  BroadcastRead,
} from '@/features/broadcast/types';

function makeBroadcast(
  overrides: Partial<BroadcastRead> = {},
): BroadcastRead {
  return {
    broadcast_id: 1,
    school_id: 1,
    class_id: null,
    route_id: null,
    scope: 'school',
    role_name: 'School Admin',
    sender_name: 'Admin',
    sender_user_id: 1,
    message: 'School closes tomorrow',
    created_at: '2026-12-30T09:00:00',
    attachments: [],
    ...overrides,
  };
}

const ADMIN: BroadcastActor = {
  userId: 1,
  role: 'admin',
  displayName: 'Tester',
  username: 'tester',
};

const CLASS_NAMES = new Map([['10', 'Grade 6 - A']]);
const ROUTE_NAMES = new Map([['5', 'North Route']]);

describe('broadcast audience helpers', () => {
  it('returns role-scoped allowed audiences with school fallback', () => {
    expect(allowedBroadcastScopes('admin')).toEqual([
      'school',
      'class',
      'route',
      'pilot',
    ]);
    expect(allowedBroadcastScopes('subadmin')).toEqual([
      'school',
      'class',
      'route',
      'pilot',
    ]);
    expect(allowedBroadcastScopes('staff')).toEqual([
      'school',
      'class',
      'route',
      'pilot',
    ]);
    expect(allowedBroadcastScopes('teacher')).toEqual(['school', 'class']);
    expect(allowedBroadcastScopes('pilot')).toEqual(['school', 'route']);
    expect(allowedBroadcastScopes('parent')).toEqual(['school']);
    expect(allowedBroadcastScopes(null)).toEqual(['school']);
  });

  it('builds audience dropdown options and labels', () => {
    expect(broadcastAudienceOptions('teacher')).toEqual([
      {value: 'school', label: 'Entire school'},
      {value: 'class', label: 'Specific class'},
    ]);
    expect(audienceOptionLabel('route')).toBe('Specific route');
    expect(audienceOptionLabel('pilot')).toBe('Pilots');
    expect(audienceOptionLabel('custom')).toBe('custom');
  });

  it('resolves audience labels for classes, routes and fallbacks', () => {
    expect(
      broadcastScopeLabel(makeBroadcast({scope: 'school'}), CLASS_NAMES, ROUTE_NAMES),
    ).toBe('Entire school');
    expect(
      broadcastScopeLabel(
        makeBroadcast({scope: 'class', class_id: 10}),
        CLASS_NAMES,
        ROUTE_NAMES,
      ),
    ).toBe('Class: Grade 6 - A');
    expect(
      broadcastScopeLabel(
        makeBroadcast({scope: 'class', class_id: 99}),
        CLASS_NAMES,
        ROUTE_NAMES,
      ),
    ).toBe('Class: Unknown class');
    expect(
      broadcastScopeLabel(
        makeBroadcast({scope: 'route', route_id: 5}),
        CLASS_NAMES,
        ROUTE_NAMES,
      ),
    ).toBe('Route: North Route');
    expect(
      broadcastScopeLabel(
        makeBroadcast({scope: 'route', route_id: 42}),
        CLASS_NAMES,
        ROUTE_NAMES,
      ),
    ).toBe('Route: #42');
    expect(
      broadcastScopeLabel(makeBroadcast({scope: 'pilot'}), CLASS_NAMES, ROUTE_NAMES),
    ).toBe('Pilots');
  });
});

describe('broadcast preview and formatting helpers', () => {
  it('flattens rich text while preserving line breaks and decoding entities', () => {
    expect(
      richTextToPlainText(
        '<p>School <b>closed</b> &amp; offices shut</p><p>Line 2<br/>Line 3&nbsp;ok</p>',
      ),
    ).toBe('School closed & offices shut\nLine 2\nLine 3 ok');
    expect(richTextToPlainText('  Plain message  ')).toBe('Plain message');
    expect(richTextToPlainText(null)).toBe('');
  });

  it('derives preview, first-line title and sender fallbacks', () => {
    const item = makeBroadcast({
      message: '<p>First line</p><p>Second line</p>',
      sender_name: '  ',
      role_name: '',
    });
    expect(broadcastPreview(item)).toBe('First line\nSecond line');
    expect(broadcastTitle(item)).toBe('First line');
    expect(broadcastTitle(makeBroadcast({message: '   '}))).toBe(
      'Announcement',
    );
    expect(broadcastSenderName(item)).toBe('Unknown sender');
    expect(broadcastRoleName(item)).toBe('School');
    expect(
      broadcastSenderName(makeBroadcast({sender_name: 'Ravi'})),
    ).toBe('Ravi');
  });

  it('formats broadcast dates with a fallback for missing values', () => {
    expect(formatBroadcastDate('2026-12-30T10:15:00')).toBe(
      '30 Dec 2026, 10:15 AM',
    );
    expect(formatBroadcastDate(null)).toBe('Date unavailable');
    expect(formatBroadcastDate('not-a-date')).toBe('Date unavailable');
  });
});

describe('broadcast authorship helpers', () => {
  it('prefers sender_user_id and falls back to sender name for legacy rows', () => {
    expect(
      isOwnBroadcast(makeBroadcast({sender_user_id: 1}), ADMIN),
    ).toBe(true);
    expect(
      isOwnBroadcast(
        makeBroadcast({sender_user_id: 2, sender_name: 'Tester'}),
        ADMIN,
      ),
    ).toBe(false);
    expect(
      isOwnBroadcast(
        makeBroadcast({sender_user_id: null, sender_name: '  tester '}),
        ADMIN,
      ),
    ).toBe(true);
    expect(
      isOwnBroadcast(
        makeBroadcast({sender_user_id: null, sender_name: ''}),
        ADMIN,
      ),
    ).toBe(false);
    expect(
      isOwnBroadcast(makeBroadcast({sender_user_id: 1}), {
        ...ADMIN,
        userId: null,
      }),
    ).toBe(false);
    expect(
      isOwnBroadcast(
        makeBroadcast({sender_user_id: null, sender_name: 'Other'}),
        {...ADMIN, displayName: null, username: null},
      ),
    ).toBe(false);
  });

  it('splits broadcasts into posted and received lists', () => {
    const own = makeBroadcast({broadcast_id: 1, sender_user_id: 1});
    const other = makeBroadcast({broadcast_id: 2, sender_user_id: 2});
    expect(splitBroadcastsByAuthor([own, other], ADMIN)).toEqual({
      posted: [own],
      received: [other],
    });
  });

  it('lets admins/subadmins manage any row and staff only their own', () => {
    const other = makeBroadcast({sender_user_id: 2, sender_name: 'Other'});
    expect(canManageBroadcast(other, ADMIN)).toBe(true);
    expect(
      canManageBroadcast(other, {...ADMIN, role: 'subadmin'}),
    ).toBe(true);
    expect(
      canManageBroadcast(other, {...ADMIN, role: 'staff'}),
    ).toBe(false);
    expect(
      canManageBroadcast(
        makeBroadcast({sender_user_id: 1}),
        {...ADMIN, role: 'staff'},
      ),
    ).toBe(true);
    expect(
      canManageBroadcast(other, {...ADMIN, role: 'teacher'}),
    ).toBe(false);
  });
});

describe('broadcast filtering, sorting and summaries', () => {
  const broadcasts: BroadcastRead[] = [
    makeBroadcast({
      broadcast_id: 1,
      sender_user_id: 1,
      sender_name: 'Admin',
      role_name: 'School Admin',
      message: '<p>School <b>closed</b> tomorrow</p>',
      created_at: '2026-12-30T09:00:00',
    }),
    makeBroadcast({
      broadcast_id: 2,
      scope: 'class',
      class_id: 10,
      sender_user_id: 2,
      sender_name: 'Ravi',
      role_name: 'Teacher',
      message: 'Class trip permission',
      created_at: '2026-12-29T09:00:00',
    }),
    makeBroadcast({
      broadcast_id: 3,
      scope: 'route',
      route_id: 5,
      sender_user_id: 2,
      sender_name: 'Ravi',
      role_name: 'Teacher',
      message: 'Bus delayed by 10 minutes',
      created_at: '2026-12-20T09:00:00',
    }),
    makeBroadcast({
      broadcast_id: 4,
      sender_user_id: 3,
      sender_name: 'Legacy',
      role_name: 'Staff',
      message: 'Legacy notice',
      created_at: '',
    }),
  ];

  it('filters by search, audience, date range and sorts by created time', () => {
    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, search: '  grade 6 '},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([2]);

    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, search: 'ravi'},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([2, 3]);

    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, audience: 'route'},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([3]);

    expect(
      filterBroadcasts(
        broadcasts,
        {
          ...EMPTY_BROADCAST_FILTERS,
          from: '2026-12-29',
          to: '2026-12-29',
        },
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([2]);

    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, sort: 'newest'},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([1, 2, 3, 4]);

    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, sort: 'oldest'},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([4, 3, 2, 1]);

    // Date filters exclude rows with an unparseable timestamp.
    expect(
      filterBroadcasts(
        broadcasts,
        {...EMPTY_BROADCAST_FILTERS, from: '2026-12-01'},
        CLASS_NAMES,
        ROUTE_NAMES,
      ).map(item => item.broadcast_id),
    ).toEqual([1, 2, 3]);
  });

  it('validates from/to date ranges', () => {
    expect(validateBroadcastDateRange('2026-12-30', '2026-12-29')).toBe(
      'From date must be on or before To date.',
    );
    expect(validateBroadcastDateRange('2026-12-29', '2026-12-29')).toBeNull();
    expect(validateBroadcastDateRange('', '2026-12-29')).toBeNull();
    expect(validateBroadcastDateRange('2026-12-29', '')).toBeNull();
  });

  it('counts broadcasts created in the last seven days', () => {
    const nowMs = new Date('2026-12-30T12:00:00').getTime();
    expect(recentBroadcastCount(broadcasts, nowMs)).toBe(2);
    expect(
      recentBroadcastCount(
        [makeBroadcast({created_at: '2026-12-23T12:00:00'})],
        nowMs,
      ),
    ).toBe(1);
    expect(
      recentBroadcastCount(
        [makeBroadcast({created_at: '2026-12-23T11:59:59'})],
        nowMs,
      ),
    ).toBe(0);
  });
});

describe('broadcast draft, validation and payload helpers', () => {
  it('converts a broadcast to an edit draft with plain-text message', () => {
    expect(
      broadcastToDraft(
        makeBroadcast({
          scope: 'class',
          class_id: 10,
          route_id: null,
          message: '<p>Hello</p><p>World</p>',
        }),
      ),
    ).toEqual({
      scope: 'class',
      classId: '10',
      routeId: '',
      message: 'Hello\nWorld',
    });
  });

  it('detects dirty drafts across audience and message fields', () => {
    expect(isBroadcastDraftDirty(EMPTY_BROADCAST_DRAFT, EMPTY_BROADCAST_DRAFT)).toBe(
      false,
    );
    expect(
      isBroadcastDraftDirty(
        {...EMPTY_BROADCAST_DRAFT, message: 'Hi'},
        EMPTY_BROADCAST_DRAFT,
      ),
    ).toBe(true);
    expect(
      isBroadcastDraftDirty(
        {...EMPTY_BROADCAST_DRAFT, scope: 'class'},
        EMPTY_BROADCAST_DRAFT,
      ),
    ).toBe(true);
    expect(
      isBroadcastDraftDirty(
        {...EMPTY_BROADCAST_DRAFT, classId: '10'},
        EMPTY_BROADCAST_DRAFT,
      ),
    ).toBe(true);
    expect(
      isBroadcastDraftDirty(
        {...EMPTY_BROADCAST_DRAFT, routeId: '5'},
        EMPTY_BROADCAST_DRAFT,
      ),
    ).toBe(true);
  });

  it('validates required message and audience targets by mode', () => {
    expect(
      validateBroadcastDraft(EMPTY_BROADCAST_DRAFT, {editing: false}),
    ).toEqual({message: 'Enter a message'});
    expect(
      validateBroadcastDraft(
        {...EMPTY_BROADCAST_DRAFT, scope: 'class', message: 'Hi'},
        {editing: false},
      ),
    ).toEqual({classId: 'Select a class'});
    expect(
      validateBroadcastDraft(
        {...EMPTY_BROADCAST_DRAFT, scope: 'route', message: 'Hi'},
        {editing: false},
      ),
    ).toEqual({routeId: 'Select a route'});
    expect(
      validateBroadcastDraft(
        {...EMPTY_BROADCAST_DRAFT, scope: 'class', message: '   '},
        {editing: true},
      ),
    ).toEqual({message: 'Enter a message'});
    expect(
      validateBroadcastDraft(
        {...EMPTY_BROADCAST_DRAFT, scope: 'class', message: 'Hello'},
        {editing: true},
      ),
    ).toEqual({});
    expect(
      validateBroadcastDraft(
        {
          scope: 'class',
          classId: '10',
          routeId: '',
          message: 'Hello',
        },
        {editing: false},
      ),
    ).toEqual({});
  });

  it('builds create and update payloads with trimmed messages', () => {
    expect(
      buildBroadcastCreatePayload({
        scope: 'school',
        classId: '',
        routeId: '',
        message: '  School closed  ',
      }),
    ).toEqual({
      scope: 'school',
      class_id: null,
      route_id: null,
      message: 'School closed',
    });
    expect(
      buildBroadcastCreatePayload({
        scope: 'class',
        classId: '10',
        routeId: '',
        message: ' Class trip ',
      }),
    ).toEqual({
      scope: 'class',
      class_id: 10,
      route_id: null,
      message: 'Class trip',
    });
    expect(
      buildBroadcastCreatePayload({
        scope: 'route',
        classId: '',
        routeId: '5',
        message: ' Bus delayed ',
      }),
    ).toEqual({
      scope: 'route',
      class_id: null,
      route_id: 5,
      message: 'Bus delayed',
    });
    expect(
      buildBroadcastUpdatePayload({
        scope: 'school',
        classId: '',
        routeId: '',
        message: '  Updated text  ',
      }),
    ).toEqual({message: 'Updated text'});
  });
});
