import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import type {MyProfile, ParentChild} from '@/core/api/types';
import * as profileApi from '@/features/profile/api';
import {ProfileScreen} from '@/features/profile/screens/ProfileScreen';
import {
  CURRENT_PASSWORD_REQUIRED_MESSAGE,
  PASSWORDS_MISMATCH_MESSAGE,
} from '@/features/profile/validation';

const mockAuth = {
  user: {
    userId: 21,
    role: 'parent',
    schoolId: 5,
    linkedPersonId: null,
    username: 'parent1',
    email: 'parent1@example.com',
    displayName: 'Anita Rao',
    schoolName: 'Green Valley School',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
  },
  retryMe: jest.fn(async () => undefined),
};

jest.mock('@/app/providers/AuthProvider', () => ({
  useAuth: () => mockAuth,
}));

function makeProfile(overrides: Partial<MyProfile> = {}): MyProfile {
  return {
    user_id: 21,
    username: 'parent1',
    role: 'parent',
    school_id: 5,
    school_name: 'Green Valley School',
    school_logo_url: null,
    email: 'parent1@example.com',
    display_name: 'Anita Rao',
    avatar_url: null,
    is_active: true,
    account_status: 'Active',
    account_created_at: '2025-01-10T00:00:00',
    joined_on: null,
    phone: '9876543210',
    date_of_birth: null,
    gender: null,
    marital_status: null,
    present_address: null,
    permanent_address: null,
    address: '12 Lake Road',
    emergency_number: '9000000000',
    designation: null,
    person_type: null,
    editable_fields: ['full_name', 'address', 'emergency_number'],
    ...overrides,
  };
}

const children: ParentChild[] = [
  {
    student_id: 7,
    school_id: 5,
    class_id: 2,
    class_name: 'Grade 5',
    admission_no: 'ADM-7',
    name: 'Aarav Rao',
    photo_url: null,
  },
];

const clients: QueryClient[] = [];

async function renderProfile() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ProfileScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    mockAuth.retryMe.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders a parent profile with children and editable sections', async () => {
    jest
      .spyOn(profileApi, 'getMyProfile')
      .mockResolvedValue(makeProfile());
    const childrenSpy = jest
      .spyOn(profileApi, 'getMyChildren')
      .mockResolvedValue(children);

    const {findAllByText, getByText, getByTestId} = await renderProfile();

    expect(await findAllByText('Anita Rao')).not.toHaveLength(0);
    expect(getByText('My Profile')).toBeTruthy();
    expect(getByText('PAR0021')).toBeTruthy();
    expect(getByTestId('profile-status-badge')).toBeTruthy();
    expect(getByText('Personal Information')).toBeTruthy();
    expect(getByText('Contact Information')).toBeTruthy();
    expect(getByText('My Children')).toBeTruthy();
    expect(getByText('Account & Security')).toBeTruthy();
    expect(getByTestId('profile-edit-button')).toBeTruthy();
    expect(getByTestId('profile-personal-edit-button')).toBeTruthy();
    expect(getByTestId('profile-contact-edit-button')).toBeTruthy();
    expect(getByText('12 Lake Road')).toBeTruthy();
    expect(getByText('Parent')).toBeTruthy();

    await waitFor(() => {
      expect(getByTestId('profile-child-7')).toBeTruthy();
    });
    expect(childrenSpy).toHaveBeenCalledTimes(1);
    expect(getByText('Aarav Rao')).toBeTruthy();
    expect(getByText('Grade 5 · Adm. ADM-7')).toBeTruthy();
  });

  it('shows a read-only administrative profile for admins with no children card', async () => {
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(
      makeProfile({
        user_id: 3,
        username: 'admin1',
        role: 'admin',
        display_name: 'Ravi Principal',
        phone: '9999999999',
        editable_fields: [],
        designation: null,
        person_type: null,
      }),
    );
    const childrenSpy = jest.spyOn(profileApi, 'getMyChildren');

    const {findAllByText, getByText, getAllByText, queryByTestId, queryByText} =
      await renderProfile();

    expect(await findAllByText('Ravi Principal')).not.toHaveLength(0);
    expect(getByText('Administrative Information')).toBeTruthy();
    expect(getAllByText('School Admin')).not.toHaveLength(0);
    expect(queryByTestId('profile-edit-button')).toBeNull();
    expect(queryByTestId('profile-personal-edit-button')).toBeNull();
    expect(queryByTestId('profile-contact-edit-button')).toBeNull();
    expect(queryByText('My Children')).toBeNull();
    expect(getByText('Personal Information')).toBeTruthy();
    expect(getByText('Contact Information')).toBeTruthy();
    expect(childrenSpy).not.toHaveBeenCalled();
  });

  it('shows professional information for teachers', async () => {
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(
      makeProfile({
        user_id: 42,
        username: 'teacher1',
        role: 'teacher',
        display_name: 'Ms. Sharma',
        designation: 'Mathematics Teacher',
        person_type: 'teacher',
        joined_on: '2024-06-01',
        phone: '9876543210',
        editable_fields: ['full_name', 'phone', 'date_of_birth'],
      }),
    );

    const {findAllByText, getByText, getAllByText, queryByText, queryByTestId} =
      await renderProfile();

    expect(await findAllByText('Ms. Sharma')).not.toHaveLength(0);
    expect(getByText('Professional Information')).toBeTruthy();
    expect(getByText('Mathematics Teacher')).toBeTruthy();
    expect(getByText('Teaching')).toBeTruthy();
    expect(getAllByText('TCH0042')).not.toHaveLength(0);
    expect(getByText('1 Jun 2024')).toBeTruthy();
    expect(queryByText('My Children')).toBeNull();
    expect(queryByText('Administrative Information')).toBeNull();
    expect(queryByTestId('profile-edit-button')).toBeTruthy();
  });

  it('surfaces a load error and retries from the error state', async () => {
    const profileSpy = jest
      .spyOn(profileApi, 'getMyProfile')
      .mockRejectedValueOnce(new Error('Network down'));
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue([]);

    const {findByTestId, getByText, queryByTestId} = await renderProfile();

    expect(await findByTestId('profile-error-state')).toBeTruthy();
    expect(getByText("Couldn't load your profile")).toBeTruthy();
    expect(getByText('Network down')).toBeTruthy();

    profileSpy.mockResolvedValueOnce(makeProfile());
    await fireEvent.press(getByText('Try Again'));

    await waitFor(() => {
      expect(queryByTestId('profile-error-state')).toBeNull();
    });
    expect(await findByTestId('profile-summary-card')).toBeTruthy();
    expect(profileSpy).toHaveBeenCalledTimes(2);
  });

  it('sends only changed fields when editing the profile and shows a success notice', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);
    const updateSpy = jest
      .spyOn(profileApi, 'updateMyProfile')
      .mockResolvedValue({...profile, address: '14 River Road'});

    const {findAllByText, getByTestId, findByTestId} = await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-edit-button'));
    expect(await findByTestId('edit-profile-sheet')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('profile-field-address'),
      '14 River Road',
    );
    await fireEvent.press(getByTestId('profile-save-button'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({address: '14 River Road'});
    });
    expect(await findByTestId('profile-notice-banner')).toBeTruthy();
    expect(await findAllByText('Your profile has been updated')).not.toHaveLength(0);
    expect(mockAuth.retryMe).toHaveBeenCalledTimes(1);
  });

  it('shows the backend error when saving the profile fails', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);
    const updateSpy = jest
      .spyOn(profileApi, 'updateMyProfile')
      .mockRejectedValue(new Error('Update rejected'));

    const {findAllByText, getByTestId, findByTestId} = await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-edit-button'));
    await fireEvent.changeText(
      getByTestId('profile-field-emergency_number'),
      '1234567890',
    );
    await fireEvent.press(getByTestId('profile-save-button'));

    expect(await findByTestId('edit-profile-error')).toBeTruthy();
    expect(updateSpy).toHaveBeenCalledWith({emergency_number: '1234567890'});
    expect(mockAuth.retryMe).not.toHaveBeenCalled();
  });

  it('blocks saving an empty full name in the edit sheet', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);
    const updateSpy = jest.spyOn(profileApi, 'updateMyProfile');

    const {findAllByText, getByTestId, findByTestId, findByText} =
      await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-edit-button'));
    await fireEvent.changeText(getByTestId('profile-field-full_name'), '   ');
    await fireEvent.press(getByTestId('profile-save-button'));

    expect(await findByTestId('edit-profile-error')).toBeTruthy();
    expect(await findByText('Full name cannot be empty.')).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('guards closing an edit sheet with unsaved changes', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);

    const {
      findAllByText,
      getByTestId,
      findByTestId,
      findByText,
      queryByText,
      queryByTestId,
    } = await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-edit-button'));
    await fireEvent.changeText(
      getByTestId('profile-field-emergency_number'),
      '9000011111',
    );
    await fireEvent.press(getByTestId('profile-cancel-button'));

    expect(await findByText('You have unsaved changes.')).toBeTruthy();
    await fireEvent.press(getByTestId('profile-keep-editing-button'));
    await waitFor(() => {
      expect(queryByText('You have unsaved changes.')).toBeNull();
    });
    expect(
      getByTestId('profile-field-emergency_number').props.value,
    ).toBe('9000011111');

    await fireEvent.press(getByTestId('profile-cancel-button'));
    await fireEvent.press(await findByTestId('profile-discard-button'));
    await waitFor(() => {
      expect(queryByTestId('edit-profile-sheet')).toBeNull();
    });
  });

  it('validates and changes the password from the security sheet', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);
    const changeSpy = jest
      .spyOn(profileApi, 'changePassword')
      .mockResolvedValue({message: 'Password changed'});

    const {findAllByText, getByTestId, findByTestId, findByText} =
      await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-change-password-button'));
    expect(await findByTestId('change-password-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('password-save-button'));
    expect(await findByText(CURRENT_PASSWORD_REQUIRED_MESSAGE)).toBeTruthy();
    expect(changeSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('change-password-current'),
      'oldpass123',
    );
    await fireEvent.changeText(
      getByTestId('change-password-new'),
      'newpass123',
    );
    await fireEvent.changeText(
      getByTestId('change-password-confirm'),
      'newpass124',
    );
    await fireEvent.press(getByTestId('password-save-button'));
    expect(await findByText(PASSWORDS_MISMATCH_MESSAGE)).toBeTruthy();
    expect(changeSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('change-password-confirm'),
      'newpass123',
    );
    await fireEvent.press(getByTestId('password-save-button'));

    await waitFor(() => {
      expect(changeSpy).toHaveBeenCalledWith('oldpass123', 'newpass123');
    });
    expect(
      await findByText('Your password has been changed.'),
    ).toBeTruthy();
    expect(mockAuth.retryMe).not.toHaveBeenCalled();
  });

  it('shows the server error when the current password is wrong', async () => {
    const profile = makeProfile();
    jest.spyOn(profileApi, 'getMyProfile').mockResolvedValue(profile);
    jest.spyOn(profileApi, 'getMyChildren').mockResolvedValue(children);
    jest
      .spyOn(profileApi, 'changePassword')
      .mockRejectedValue(new Error('Current password is incorrect'));

    const {findAllByText, getByTestId, findByTestId, findByText} =
      await renderProfile();
    await findAllByText('Anita Rao');

    await fireEvent.press(getByTestId('profile-change-password-button'));
    await fireEvent.changeText(
      getByTestId('change-password-current'),
      'wrongpass1',
    );
    await fireEvent.changeText(
      getByTestId('change-password-new'),
      'newpass123',
    );
    await fireEvent.changeText(
      getByTestId('change-password-confirm'),
      'newpass123',
    );
    await fireEvent.press(getByTestId('password-save-button'));

    expect(await findByTestId('change-password-error')).toBeTruthy();
    expect(await findByText('Current password is incorrect')).toBeTruthy();
  });
});
