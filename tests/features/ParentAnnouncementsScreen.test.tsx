import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as announcementsApi from '@/features/announcements/api';
import {ParentAnnouncementsScreen} from '@/features/announcements/screens/ParentAnnouncementsScreen';
import type {
  ParentAnnouncement,
  ParentAnnouncementListResponse,
} from '@/features/announcements/types';

function makeAnnouncement(
  overrides: Partial<ParentAnnouncement> = {},
): ParentAnnouncement {
  return {
    broadcast_id: 11,
    title: 'Sports Day',
    description: '<p>Annual <b>sports</b> day</p>',
    category: 'events',
    priority: 'important',
    publisher: 'Principal',
    published_at: '2026-03-15T10:30:00',
    expires_at: '2026-03-20T23:59:00',
    scope: 'school',
    class_id: null,
    route_id: null,
    student_id: null,
    child_name: null,
    attachment_indicator: true,
    acknowledgement_required: true,
    acknowledged_at: null,
    attachments: [
      {
        attachment_id: 3,
        original_name: 'schedule.pdf',
        content_type: 'application/pdf',
        size_bytes: 1536,
        download_url: '/api/download/3',
      },
    ],
    ...overrides,
  };
}

function listResponse(
  items: ParentAnnouncement[],
  overrides: Partial<ParentAnnouncementListResponse> = {},
): ParentAnnouncementListResponse {
  return {
    page: 1,
    page_size: 10,
    total: items.length,
    total_pages: 1,
    items,
    ...overrides,
  };
}

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ParentAnnouncementsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('ParentAnnouncementsScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('lists announcements from the parent endpoint with plain-text previews', async () => {
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([makeAnnouncement()]));

    const {findByText, getByText, getByLabelText} = await renderScreen();

    expect(await findByText('Sports Day')).toBeTruthy();
    expect(
      getByText('Events · Principal · 15 Mar 2026, 10:30 AM'),
    ).toBeTruthy();
    expect(getByText('Annual sports day')).toBeTruthy();
    expect(getByText('Important')).toBeTruthy();
    expect(getByText('Action needed')).toBeTruthy();
    expect(getByLabelText('Has attachments')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledWith({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
  });

  it('shows an empty state when the server returns no announcements', async () => {
    jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([]));

    const {findByText, getByText, queryByText} = await renderScreen();

    expect(await findByText('No announcements match these filters.')).toBeTruthy();
    expect(getByText('Try adjusting your search or filters.')).toBeTruthy();
    expect(queryByText('Try Again')).toBeNull();
  });

  it('commits search on submit and applies filter-sheet selections', async () => {
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([makeAnnouncement()]));

    const {findByText, getByTestId, getByText} = await renderScreen();
    await findByText('Sports Day');
    expect(listSpy).toHaveBeenLastCalledWith({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });

    await fireEvent.changeText(
      getByTestId('announcements-search-input'),
      'sports',
    );
    // Typing alone must not query the server until search is submitted.
    expect(listSpy).toHaveBeenCalledTimes(1);
    await fireEvent(getByTestId('announcements-search-input'), 'submitEditing');
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        search: 'sports',
        sort: 'newest',
        page: 1,
        page_size: 10,
      });
    });

    await fireEvent.press(getByTestId('announcements-filters-button'));
    const sheet = within(getByTestId('announcements-filter-sheet'));
    expect(getByText('Announcement filters')).toBeTruthy();
    await fireEvent.press(sheet.getByText('Events'));
    await fireEvent.press(sheet.getByText('Urgent'));
    await fireEvent.press(sheet.getByText('Action needed'));
    await fireEvent.press(sheet.getByText('Oldest first'));
    await fireEvent.press(sheet.getByText('Apply Filters'));

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        search: 'sports',
        category: 'events',
        priority: 'urgent',
        read_status: 'unread',
        sort: 'oldest',
        page: 1,
        page_size: 10,
      });
    });
  });

  it('resets search, filters and page from the Reset button', async () => {
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([makeAnnouncement()]));

    const {findByText, getByTestId} = await renderScreen();
    await findByText('Sports Day');

    await fireEvent.changeText(
      getByTestId('announcements-search-input'),
      'sports',
    );
    await fireEvent(getByTestId('announcements-search-input'), 'submitEditing');
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        search: 'sports',
        sort: 'newest',
        page: 1,
        page_size: 10,
      });
    });

    await fireEvent.press(getByTestId('announcements-reset-button'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        sort: 'newest',
        page: 1,
        page_size: 10,
      });
    });
    expect(getByTestId('announcements-search-input').props.value).toBe('');
  });

  it('clears search through the search bar clear button', async () => {
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([makeAnnouncement()]));

    const {findByText, getByTestId, getByLabelText} = await renderScreen();
    await findByText('Sports Day');

    await fireEvent.changeText(
      getByTestId('announcements-search-input'),
      'sports',
    );
    await fireEvent(getByTestId('announcements-search-input'), 'submitEditing');
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
    });

    await fireEvent.press(getByLabelText('Clear search'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        sort: 'newest',
        page: 1,
        page_size: 10,
      });
    });
    expect(getByTestId('announcements-search-input').props.value).toBe('');
  });

  it('moves between pages using server pagination', async () => {
    const pageOne = makeAnnouncement({broadcast_id: 11, title: 'Page one notice'});
    const pageTwo = makeAnnouncement({broadcast_id: 12, title: 'Page two notice'});
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockImplementation(async params => {
        if (params.page === 2) {
          return listResponse([pageTwo], {
            page: 2,
            total: 2,
            total_pages: 2,
          });
        }
        return listResponse([pageOne], {total: 2, total_pages: 2});
      });

    const {findByText, getByLabelText, queryByText} = await renderScreen();
    await findByText('Page one notice');
    expect(queryByText('Page 1 of 2')).toBeTruthy();

    await fireEvent.press(getByLabelText('Next page'));

    expect(await findByText('Page two notice')).toBeTruthy();
    expect(queryByText('Page one notice')).toBeNull();
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        sort: 'newest',
        page: 2,
        page_size: 10,
      });
    });
  });

  it('opens the detail sheet, acknowledges and refreshes the announcement', async () => {
    const open = makeAnnouncement();
    const acknowledged = makeAnnouncement({
      acknowledged_at: '2026-03-16T09:00:00',
    });
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([open]));
    const detailSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncementDetail')
      .mockResolvedValueOnce(open)
      .mockResolvedValue(acknowledged);
    const ackSpy = jest
      .spyOn(announcementsApi, 'acknowledgeParentAnnouncement')
      .mockResolvedValue({
        broadcast_id: 11,
        acknowledged_at: '2026-03-16T09:00:00',
        already_acknowledged: false,
      });

    const {
      findByText,
      getByText,
      getByTestId,
      findByTestId,
      queryByTestId,
      findAllByText,
    } = await renderScreen();
    await findByText('Sports Day');

    await fireEvent.press(getByTestId('announcement-card-11'));

    expect(await findByTestId('announcement-detail-sheet')).toBeTruthy();
    expect(detailSpy).toHaveBeenCalledWith(11);
    expect(await findByText('School announcement · Events · Principal')).toBeTruthy();
    expect(getByTestId('announcement-attachment-3')).toBeTruthy();
    expect(getByText('schedule.pdf')).toBeTruthy();
    expect(getByText('2 KB · application/pdf')).toBeTruthy();
    expect(
      getByText('Attachment downloads are not available in the Android app yet.'),
    ).toBeTruthy();
    expect(getByText('Whole school')).toBeTruthy();
    expect(getByText('Required — use the button below')).toBeTruthy();

    await fireEvent.press(getByTestId('announcement-acknowledge-button'));

    await waitFor(() => {
      expect(ackSpy).toHaveBeenCalledWith(11);
    });
    expect(await findAllByText('Acknowledgement recorded')).not.toHaveLength(0);
    expect(await findByText('Acknowledged 16 Mar 2026, 9:00 AM')).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('announcement-acknowledge-button')).toBeNull();
    });
    expect(detailSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('hides the acknowledge button for acknowledged or non-required announcements', async () => {
    const notRequired = makeAnnouncement({
      acknowledgement_required: false,
      attachments: [],
      attachment_indicator: false,
    });
    jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([notRequired]));
    jest
      .spyOn(announcementsApi, 'getParentAnnouncementDetail')
      .mockResolvedValue(notRequired);

    const {findByText, getByTestId, findByTestId, queryByTestId} =
      await renderScreen();
    await findByText('Sports Day');

    await fireEvent.press(getByTestId('announcement-card-11'));
    expect(await findByTestId('announcement-detail-sheet')).toBeTruthy();
    expect(await findByText('Not required')).toBeTruthy();
    expect(queryByTestId('announcement-acknowledge-button')).toBeNull();
    expect(queryByTestId('announcement-attachment-3')).toBeNull();
  });

  it('shows an error banner and retries when the list fails', async () => {
    const listSpy = jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockRejectedValueOnce(new Error('Announcements unavailable'))
      .mockResolvedValueOnce(listResponse([makeAnnouncement()]));

    const {findByTestId, findByText, getByText} = await renderScreen();

    expect(await findByTestId('announcements-error-banner')).toBeTruthy();
    expect(getByText('Announcements unavailable')).toBeTruthy();

    await fireEvent.press(getByText('Try Again'));

    expect(await findByText('Sports Day')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('shows the acknowledge failure inside the detail sheet', async () => {
    const open = makeAnnouncement();
    jest
      .spyOn(announcementsApi, 'getParentAnnouncements')
      .mockResolvedValue(listResponse([open]));
    jest
      .spyOn(announcementsApi, 'getParentAnnouncementDetail')
      .mockResolvedValue(open);
    jest
      .spyOn(announcementsApi, 'acknowledgeParentAnnouncement')
      .mockRejectedValue(new Error('Already acknowledged by another session'));

    const {findByText, getByTestId, findByTestId} = await renderScreen();
    await findByText('Sports Day');
    await fireEvent.press(getByTestId('announcement-card-11'));
    await findByTestId('announcement-detail-sheet');
    await fireEvent.press(
      await findByTestId('announcement-acknowledge-button'),
    );

    expect(await findByTestId('announcement-detail-notice')).toBeTruthy();
    expect(
      await findByText('Already acknowledged by another session'),
    ).toBeTruthy();
  });
});
