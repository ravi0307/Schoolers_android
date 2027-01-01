import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import type {AuthUser} from '@/core/auth/authTypes';
import {useAuthStore} from '@/core/auth/authStore';
import * as academicsApi from '@/features/academics/api';
import type {SchoolClass} from '@/features/academics/types';
import type {TeacherResponsibilities} from '@/features/attendance/types';
import * as attendanceApi from '@/features/attendance/api';
import * as broadcastApi from '@/features/broadcast/api';
import {TeacherBroadcastsScreen} from '@/features/broadcast/screens/TeacherBroadcastsScreen';
import type {BroadcastRead} from '@/features/broadcast/types';

function makeUser(): AuthUser {
  return {
    userId: 7,
    role: 'teacher',
    schoolId: 1,
    linkedPersonId: null,
    username: 'teacher',
    email: 'teacher@example.com',
    displayName: 'Ms. Teacher',
    schoolName: 'Schoolers',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
  };
}

function makeBroadcast(
  overrides: Partial<BroadcastRead> = {},
): BroadcastRead {
  return {
    broadcast_id: 1,
    school_id: 1,
    class_id: 6,
    route_id: null,
    scope: 'class',
    role_name: 'Teacher',
    sender_name: 'Ms. Teacher',
    sender_user_id: 7,
    message: 'Bring worksheets tomorrow',
    title: 'Science lab',
    category: 'general',
    priority: 'normal',
    publication_status: 'published',
    published_at: '2026-12-30T09:00:00',
    created_at: '2026-12-30T08:00:00',
    attachments: [],
    ...overrides,
  };
}

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 6,
    school_id: 1,
    name: 'Grade 6 - A',
    class_teacher_staff_id: null,
    class_teacher_id: null,
    student_count: 20,
    ...overrides,
  };
}

function makeResponsibilities(
  overrides: Partial<TeacherResponsibilities> = {},
): TeacherResponsibilities {
  return {
    staff_id: 1,
    class_teacher_classes: [{class_id: 6}],
    subject_assignments: [],
    permissions: [],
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
      <TeacherBroadcastsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('TeacherBroadcastsScreen lookups', () => {
  beforeEach(() => {
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser(),
      meStatus: 'success',
    });
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    useAuthStore.setState({
      status: 'bootstrapping',
      user: null,
      meStatus: 'idle',
    });
  });

  it('shows a classes lookup error and retries it from the screen', async () => {
    jest.spyOn(broadcastApi, 'listBroadcasts').mockResolvedValue([
      makeBroadcast(),
    ]);
    const classesSpy = jest
      .spyOn(academicsApi, 'listClasses')
      .mockRejectedValueOnce(new Error('Classes unavailable'))
      .mockResolvedValue([makeClass()]);
    jest
      .spyOn(attendanceApi, 'getMyTeacherResponsibilities')
      .mockResolvedValue(makeResponsibilities());

    const {findByTestId, findByText, queryByTestId, getByTestId} =
      await renderScreen();

    expect(await findByTestId('teacher-broadcast-classes-error')).toBeTruthy();
    expect(
      await findByText('Could not load classes: Classes unavailable'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-broadcast-responsibilities-error')).toBeNull();
    // Class labels fall back to the id until the lookup is retried.
    expect(
      getByTestId('teacher-broadcast-audience-1').props.children,
    ).toBe('Class #6');

    await fireEvent.press(getByTestId('teacher-broadcast-classes-error-retry'));

    await waitFor(() => {
      expect(queryByTestId('teacher-broadcast-classes-error')).toBeNull();
    });
    expect(classesSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(
        getByTestId('teacher-broadcast-audience-1').props.children,
      ).toBe('Grade 6 - A');
    });
  });

  it('shows a responsibilities lookup error in the create form and retries it', async () => {
    jest.spyOn(broadcastApi, 'listBroadcasts').mockResolvedValue([]);
    jest.spyOn(academicsApi, 'listClasses').mockResolvedValue([makeClass()]);
    const responsibilitiesSpy = jest
      .spyOn(attendanceApi, 'getMyTeacherResponsibilities')
      .mockRejectedValueOnce(new Error('Responsibilities unavailable'))
      .mockResolvedValue(makeResponsibilities({permissions: ['school_broadcast']}));

    const {findByTestId, findByText, queryByTestId, getByTestId} =
      await renderScreen();

    expect(
      await findByTestId('teacher-broadcast-responsibilities-error'),
    ).toBeTruthy();
    expect(
      await findByText(
        'Could not load teacher responsibilities: Responsibilities unavailable',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('teacher-broadcast-create'));

    expect(
      await findByTestId('teacher-broadcast-form-responsibilities-error'),
    ).toBeTruthy();
    expect(
      queryByTestId('teacher-broadcast-form-no-classes'),
    ).toBeNull();

    await fireEvent.press(
      getByTestId('teacher-broadcast-form-responsibilities-error-retry'),
    );

    await waitFor(() => {
      expect(
        queryByTestId('teacher-broadcast-form-responsibilities-error'),
      ).toBeNull();
    });
    expect(responsibilitiesSpy).toHaveBeenCalledTimes(2);
    expect(
      getByTestId('teacher-broadcast-form-class').props.accessibilityState
        .disabled,
    ).toBe(false);
  });

  it('shows an empty-classes message for a successful empty lookup, not an error', async () => {
    jest.spyOn(broadcastApi, 'listBroadcasts').mockResolvedValue([]);
    jest.spyOn(academicsApi, 'listClasses').mockResolvedValue([]);
    jest
      .spyOn(attendanceApi, 'getMyTeacherResponsibilities')
      .mockResolvedValue(
        makeResponsibilities({class_teacher_classes: [], permissions: []}),
      );

    const {findByTestId, queryByTestId, getByTestId} = await renderScreen();

    expect(queryByTestId('teacher-broadcast-lookup-errors')).toBeNull();
    await fireEvent.press(getByTestId('teacher-broadcast-create'));

    expect(
      await findByTestId('teacher-broadcast-form-no-classes'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-broadcast-form-classes-error')).toBeNull();
    expect(
      queryByTestId('teacher-broadcast-form-responsibilities-error'),
    ).toBeNull();
    expect(
      getByTestId('teacher-broadcast-form-class').props.accessibilityState
        .disabled,
    ).toBe(true);
  });
});
