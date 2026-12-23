import type {MyProfile} from '@/core/api/types';
import {
  ALL_EDITABLE_ORDER,
  CONTACT_FIELD_ORDER,
  PERSONAL_FIELD_ORDER,
  derivedAccountId,
  editableFields,
  normalizeValue,
  pageDescription,
  personTypeLabel,
  profileFieldValue,
  roleLabel,
  seedProfileForm,
  todayIso,
} from '@/features/profile/fields';
import {
  CURRENT_PASSWORD_REQUIRED_MESSAGE,
  FULL_NAME_REQUIRED_MESSAGE,
  NEW_PASSWORD_MAX_MESSAGE,
  NEW_PASSWORD_MIN_MESSAGE,
  PASSWORDS_MISMATCH_MESSAGE,
  buildProfileUpdate,
  isProfileDirty,
  validateChangePassword,
} from '@/features/profile/validation';

function makeProfile(overrides: Partial<MyProfile> = {}): MyProfile {
  return {
    user_id: 42,
    username: 'teacher1',
    role: 'teacher',
    school_id: 5,
    school_name: 'Green Valley School',
    school_logo_url: null,
    email: 'teacher1@example.com',
    display_name: 'Ms. Sharma',
    avatar_url: null,
    is_active: true,
    account_status: 'Active',
    account_created_at: '2025-06-01T00:00:00',
    joined_on: '2025-06-01',
    phone: '9876543210',
    date_of_birth: '1990-04-12',
    gender: 'Female',
    marital_status: null,
    present_address: '12 Lake Road',
    permanent_address: null,
    address: null,
    emergency_number: null,
    designation: 'Teacher',
    person_type: 'teacher',
    editable_fields: [
      'full_name',
      'phone',
      'date_of_birth',
      'gender',
      'marital_status',
      'present_address',
      'permanent_address',
      'emergency_number',
    ],
    ...overrides,
  };
}

describe('profile field configuration', () => {
  it('intersects each card order with the server allowlist', () => {
    const profile = makeProfile();
    expect(editableFields(profile, ALL_EDITABLE_ORDER)).toEqual([
      'full_name',
      'phone',
      'date_of_birth',
      'gender',
      'marital_status',
      'present_address',
      'permanent_address',
      'emergency_number',
    ]);
    expect(editableFields(profile, PERSONAL_FIELD_ORDER)).toEqual([
      'full_name',
      'date_of_birth',
      'gender',
      'marital_status',
      'present_address',
    ]);
    expect(editableFields(profile, CONTACT_FIELD_ORDER)).toEqual([
      'phone',
      'emergency_number',
      'permanent_address',
    ]);
  });

  it('never grants edit rights the server did not advertise', () => {
    const admin = makeProfile({role: 'admin', editable_fields: []});
    expect(editableFields(admin, ALL_EDITABLE_ORDER)).toEqual([]);
    expect(editableFields(null, ALL_EDITABLE_ORDER)).toEqual([]);

    const parent = makeProfile({
      role: 'parent',
      editable_fields: ['full_name', 'address', 'emergency_number'],
    });
    expect(editableFields(parent, ALL_EDITABLE_ORDER)).toEqual([
      'full_name',
      'address',
      'emergency_number',
    ]);
  });

  it('seeds the form from the read model', () => {
    const profile = makeProfile();
    const fields = editableFields(profile, ALL_EDITABLE_ORDER);
    const form = seedProfileForm(profile, fields);
    expect(form.full_name).toBe('Ms. Sharma');
    expect(form.phone).toBe('9876543210');
    expect(form.marital_status).toBe('');
    expect(profileFieldValue(profile, 'full_name')).toBe('Ms. Sharma');
    expect(normalizeValue('  padded  ')).toBe('padded');
    expect(normalizeValue(null)).toBe('');
    expect(normalizeValue(undefined)).toBe('');
  });

  it('derives presentational account codes and labels', () => {
    expect(derivedAccountId(42, 'teacher')).toBe('TCH0042');
    expect(derivedAccountId(7, 'parent')).toBe('PAR0007');
    expect(derivedAccountId(7, 'unknown')).toBe('USR0007');
    expect(derivedAccountId(undefined, 'admin')).toBe('ADM');
    expect(derivedAccountId(null, 'admin')).toBe('ADM0000');
    expect(roleLabel('subadmin')).toBe('Sub Admin');
    expect(roleLabel('nonsense')).toBe('Account');
    expect(roleLabel(null)).toBe('Account');
    expect(personTypeLabel('teacher')).toBe('Teaching');
    expect(personTypeLabel('support_staff')).toBe('Support_staff');
    expect(personTypeLabel('')).toBeNull();
    expect(pageDescription('parent')).toContain('family');
    expect(pageDescription('master')).toContain('access level');
    expect(pageDescription('teacher')).toContain('professional');
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('profile update payload', () => {
  const fields = ['full_name', 'phone', 'emergency_number'] as const;
  const initial = {
    full_name: 'Ms. Sharma',
    phone: '9876543210',
    emergency_number: '',
  };

  it('is not dirty when values only differ by surrounding whitespace', () => {
    expect(
      isProfileDirty(fields, {...initial, phone: '  9876543210  '}, initial),
    ).toBe(false);
    expect(isProfileDirty(fields, {...initial, phone: '9999999999'}, initial)).toBe(
      true,
    );
  });

  it('sends only changed fields and clears blanks as null', () => {
    const result = buildProfileUpdate(
      fields,
      {full_name: 'Meera Sharma', phone: '  ', emergency_number: ''},
      initial,
    );
    expect(result.error).toBeNull();
    expect(result.payload).toEqual({
      full_name: 'Meera Sharma',
      phone: null,
    });
  });

  it('returns an empty payload when nothing changed', () => {
    const result = buildProfileUpdate(fields, {...initial}, initial);
    expect(result.error).toBeNull();
    expect(result.payload).toEqual({});
  });

  it('rejects a blank full name even when it was already blank', () => {
    const result = buildProfileUpdate(
      ['full_name', 'phone'],
      {full_name: '   ', phone: '9876543210'},
      {full_name: '', phone: '9876543210'},
    );
    expect(result.error).toBe(FULL_NAME_REQUIRED_MESSAGE);
    expect(result.payload).toEqual({});
  });

  it('does not include fields outside the passed allowlist', () => {
    const result = buildProfileUpdate(
      ['phone'],
      {...initial, full_name: 'Someone Else'},
      initial,
    );
    expect(result.payload).toEqual({});
  });
});

describe('profile validation messages', () => {
  it('validates the change-password form in order', () => {
    expect(
      validateChangePassword({
        currentPassword: '',
        newPassword: 'newpass123',
        confirmPassword: 'newpass123',
      }),
    ).toBe(CURRENT_PASSWORD_REQUIRED_MESSAGE);
    expect(
      validateChangePassword({
        currentPassword: 'oldpass123',
        newPassword: 'short',
        confirmPassword: 'short',
      }),
    ).toBe(NEW_PASSWORD_MIN_MESSAGE);
    expect(
      validateChangePassword({
        currentPassword: 'oldpass123',
        newPassword: 'x'.repeat(73),
        confirmPassword: 'x'.repeat(73),
      }),
    ).toBe(NEW_PASSWORD_MAX_MESSAGE);
    expect(
      validateChangePassword({
        currentPassword: 'oldpass123',
        newPassword: 'newpass123',
        confirmPassword: 'newpass124',
      }),
    ).toBe(PASSWORDS_MISMATCH_MESSAGE);
    expect(
      validateChangePassword({
        currentPassword: 'oldpass123',
        newPassword: 'newpass123',
        confirmPassword: 'newpass123',
      }),
    ).toBeNull();
  });
});
