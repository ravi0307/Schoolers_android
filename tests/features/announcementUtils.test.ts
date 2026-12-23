import {
  ANNOUNCEMENT_FILTER_SECTIONS,
  EMPTY_ANNOUNCEMENT_FILTERS,
  acknowledgementLabel,
  announcementFilterValues,
  applyAnnouncementFilterValues,
  audienceLabel,
  buildAnnouncementParams,
  expiresLabel,
  publishedLabel,
} from '@/features/announcements/utils';

describe('parent announcement utils', () => {
  it('builds query params from filters, dropping blanks', () => {
    expect(buildAnnouncementParams(EMPTY_ANNOUNCEMENT_FILTERS, 1)).toEqual({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
    expect(
      buildAnnouncementParams(
        {
          search: 'sports day',
          category: 'events',
          priority: 'urgent',
          read_status: 'unread',
          sort: 'oldest',
        },
        2,
      ),
    ).toEqual({
      search: 'sports day',
      category: 'events',
      priority: 'urgent',
      read_status: 'unread',
      sort: 'oldest',
      page: 2,
      page_size: 10,
    });
  });

  it('maps filter sheet values to and from filters', () => {
    const filters = {
      search: 'keep',
      category: 'events',
      priority: 'urgent',
      read_status: 'unread',
      sort: 'oldest',
    };
    const values = announcementFilterValues(filters);
    expect(values).toEqual({
      category: ['events'],
      priority: ['urgent'],
      read_status: ['unread'],
      sort: ['oldest'],
    });
    expect(applyAnnouncementFilterValues(values, EMPTY_ANNOUNCEMENT_FILTERS)).toEqual(
      {...filters, search: ''},
    );
    expect(
      applyAnnouncementFilterValues(
        {category: [], priority: [], read_status: [], sort: []},
        {...filters, search: 'abc'},
      ),
    ).toEqual({
      search: 'abc',
      category: '',
      priority: '',
      read_status: '',
      sort: 'newest',
    });
  });

  it('exposes the six announcement filter categories plus priority, status and sort', () => {
    expect(ANNOUNCEMENT_FILTER_SECTIONS.map(section => section.key)).toEqual([
      'category',
      'priority',
      'read_status',
      'sort',
    ]);
    expect(
      ANNOUNCEMENT_FILTER_SECTIONS[0].options.map(option => option.value),
    ).toEqual([
      'general',
      'academic',
      'events',
      'holidays',
      'transport',
      'administration',
    ]);
  });

  it('labels audience scope', () => {
    expect(audienceLabel({scope: 'class', class_id: 4, route_id: null})).toBe(
      'Class 4',
    );
    expect(audienceLabel({scope: 'route', class_id: null, route_id: 7})).toBe(
      'Transport route 7',
    );
    expect(audienceLabel({scope: 'school', class_id: null, route_id: null})).toBe(
      'Whole school',
    );
    expect(audienceLabel({scope: 'department', class_id: null, route_id: null})).toBe(
      'department',
    );
  });

  it('labels acknowledgement and publication states', () => {
    expect(
      acknowledgementLabel({
        acknowledgement_required: false,
        acknowledged_at: '2026-03-15T10:30:00',
      }),
    ).toBe('Not required');
    expect(
      acknowledgementLabel({
        acknowledgement_required: true,
        acknowledged_at: '2026-03-15T10:30:00',
      }),
    ).toBe('Acknowledged 15 Mar 2026, 10:30 AM');
    expect(
      acknowledgementLabel({
        acknowledgement_required: true,
        acknowledged_at: null,
      }),
    ).toBe('Required — use the button below');
    expect(publishedLabel(null)).toBe('Not yet published');
    expect(publishedLabel('2026-03-15T10:30:00')).toBe(
      '15 Mar 2026, 10:30 AM',
    );
    expect(expiresLabel(null)).toBe('No expiry');
    expect(expiresLabel('2026-03-20T23:59:00')).toBe(
      '20 Mar 2026, 11:59 PM',
    );
  });
});
