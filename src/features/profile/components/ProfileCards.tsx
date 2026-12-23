import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Building2, Mail, Phone} from 'lucide-react-native';
import {resolveMediaUrl} from '@/core/api/client';
import type {MyProfile} from '@/core/api/types';
import {
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  useTheme,
} from '@/design-system';
import {formatCalendarDate} from '@/shared/format';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import {
  CONTACT_FIELD_ORDER,
  PERSONAL_FIELD_ORDER,
  derivedAccountId,
  editableFields,
  personTypeLabel,
  roleLabel,
} from '../fields';
import {useMyChildren} from '../hooks';

export interface ProfileSummaryCardProps {
  profile: MyProfile;
  onEditProfile: () => void;
  onChangePassword: () => void;
}

export function ProfileSummaryCard({
  profile,
  onEditProfile,
  onChangePassword,
}: ProfileSummaryCardProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const avatarUri = resolveMediaUrl(profile.avatar_url) || null;
  const name = profile.display_name || profile.username || 'Your account';
  const statusLabel =
    profile.account_status || (profile.is_active ? 'Active' : 'Inactive');
  const active = statusLabel === 'Active';
  const canEdit = (profile.editable_fields ?? []).length > 0;

  const metaItems = [
    {key: 'school', Icon: Building2, value: profile.school_name},
    {key: 'email', Icon: Mail, value: profile.email},
    {key: 'phone', Icon: Phone, value: profile.phone},
  ].filter(item => Boolean(item.value));

  return (
    <SchoolersCard testID="profile-summary-card">
      <View style={styles.identityRow}>
        <SchoolersAvatar uri={avatarUri} name={name} size={64} />
        <View style={styles.identityText}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sectionTitle,
              fontWeight: typography.weights.bold,
            }}>
            {name}
          </Text>
          <View style={styles.badgeRow}>
            <SchoolersBadge label={roleLabel(profile.role)} tone="primary" size="sm" />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                marginLeft: spacing.space2,
              }}>
              {derivedAccountId(profile.user_id, profile.role)}
            </Text>
          </View>
          {metaItems.map(({key, Icon, value}) => (
            <View key={key} style={styles.metaRow}>
              <Icon size={14} color={colors.textMuted} />
              <Text
                numberOfLines={1}
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginLeft: 6,
                  flex: 1,
                }}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.statusRow, {marginTop: spacing.space3}]}>
        <SchoolersBadge
          testID="profile-status-badge"
          label={statusLabel}
          tone={active ? 'success' : 'neutral'}
          size="sm"
        />
      </View>

      <View style={styles.actionsRow}>
        {canEdit ? (
          <SchoolersButton
            testID="profile-edit-button"
            label="Edit Profile"
            variant="primary"
            size="compact"
            onPress={onEditProfile}
            style={styles.actionButton}
          />
        ) : null}
        <SchoolersButton
          testID="profile-change-password-button"
          label="Change Password"
          variant="outline"
          size="compact"
          onPress={onChangePassword}
          style={styles.actionButton}
        />
      </View>
    </SchoolersCard>
  );
}

export interface PersonalInformationCardProps {
  profile: MyProfile;
  onEdit: () => void;
}

export function PersonalInformationCard({
  profile,
  onEdit,
}: PersonalInformationCardProps): React.JSX.Element {
  const canEdit = editableFields(profile, PERSONAL_FIELD_ORDER).length > 0;
  return (
    <SchoolersCard
      title="Personal Information"
      headerRight={
        canEdit ? (
          <SchoolersButton
            testID="profile-personal-edit-button"
            label="Edit"
            variant="outline"
            size="compact"
            onPress={onEdit}
          />
        ) : undefined
      }>
      <InfoList>
        <InfoRow label="Full Name" value={profile.display_name} />
        {profile.date_of_birth ? (
          <InfoRow
            label="Date of Birth"
            value={formatCalendarDate(profile.date_of_birth)}
          />
        ) : null}
        {profile.gender ? (
          <InfoRow label="Gender" value={profile.gender} />
        ) : null}
        {profile.marital_status ? (
          <InfoRow label="Marital Status" value={profile.marital_status} />
        ) : null}
        {profile.present_address ? (
          <InfoRow label="Present Address" value={profile.present_address} />
        ) : null}
      </InfoList>
    </SchoolersCard>
  );
}

export interface ContactInformationCardProps {
  profile: MyProfile;
  onEdit: () => void;
}

export function ContactInformationCard({
  profile,
  onEdit,
}: ContactInformationCardProps): React.JSX.Element {
  const canEdit = editableFields(profile, CONTACT_FIELD_ORDER).length > 0;
  const addressValue = profile.permanent_address || profile.address;

  return (
    <SchoolersCard
      title="Contact Information"
      subtitle="Your email address is changed by the school admin."
      headerRight={
        canEdit ? (
          <SchoolersButton
            testID="profile-contact-edit-button"
            label="Edit"
            variant="outline"
            size="compact"
            onPress={onEdit}
          />
        ) : undefined
      }>
      <InfoList>
        <InfoRow label="Email Address" value={profile.email} />
        {profile.phone ? (
          <InfoRow label="Mobile Number" value={profile.phone} />
        ) : null}
        {profile.emergency_number ? (
          <InfoRow label="Emergency Number" value={profile.emergency_number} />
        ) : null}
        {addressValue ? (
          <InfoRow
            label={profile.permanent_address ? 'Permanent Address' : 'Address'}
            value={addressValue}
          />
        ) : null}
      </InfoList>
    </SchoolersCard>
  );
}

export interface AccountSecurityCardProps {
  profile: MyProfile;
  onChangePassword: () => void;
}

export function AccountSecurityCard({
  profile,
  onChangePassword,
}: AccountSecurityCardProps): React.JSX.Element {
  const {colors, typography} = useTheme();
  const statusLabel =
    profile.account_status || (profile.is_active ? 'Active' : 'Inactive');
  const active = statusLabel === 'Active';

  return (
    <SchoolersCard
      title="Account & Security"
      headerRight={
        <SchoolersButton
          testID="profile-account-change-password-button"
          label="Change Password"
          variant="outline"
          size="compact"
          onPress={onChangePassword}
        />
      }>
      <InfoList>
        <InfoRow label="Username" value={profile.username} />
        <InfoRow label="Account Status">
          <SchoolersBadge
            label={statusLabel}
            tone={active ? 'success' : 'neutral'}
            size="sm"
          />
        </InfoRow>
        <InfoRow label="Password">
          <Text
            accessibilityLabel="Password is hidden"
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              letterSpacing: 1.5,
            }}>
            ••••••••
          </Text>
        </InfoRow>
        <InfoRow label="Two-Factor Authentication">
          <SchoolersBadge label="Not available" tone="neutral" size="sm" />
        </InfoRow>
      </InfoList>
    </SchoolersCard>
  );
}

export function ChildrenCard(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const {data: children, isLoading, isError} = useMyChildren(true);

  return (
    <SchoolersCard
      title="My Children"
      subtitle="Each linked student record, as maintained by the school.">
      {isLoading ? (
        <Text
          style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
          Loading linked children…
        </Text>
      ) : isError ? (
        <Text
          style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
          Your linked children could not be loaded right now. Try again later.
        </Text>
      ) : children && children.length > 0 ? (
        <View>
          {children.map(child => {
            const meta =
              [
                child.class_name,
                child.admission_no ? `Adm. ${child.admission_no}` : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Class not recorded';
            return (
              <View
                key={child.student_id}
                testID={`profile-child-${child.student_id}`}
                style={[styles.childRow, {paddingVertical: spacing.space2}]}>
                <SchoolersAvatar
                  uri={resolveMediaUrl(child.photo_url) || null}
                  name={child.name}
                  size={40}
                />
                <View style={styles.childBody}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.semibold,
                    }}>
                    {child.name || 'Student'}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      marginTop: 1,
                    }}>
                    {meta}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyWrap}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
              textAlign: 'center',
            }}>
            No children linked
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              textAlign: 'center',
              marginTop: spacing.space1,
            }}>
            Ask the school office to link your children to this parent account.
          </Text>
        </View>
      )}
    </SchoolersCard>
  );
}

export interface ProfessionalInformationCardProps {
  profile: MyProfile;
  subtitle: string;
}

export function ProfessionalInformationCard({
  profile,
  subtitle,
}: ProfessionalInformationCardProps): React.JSX.Element {
  return (
    <SchoolersCard title="Professional Information" subtitle={subtitle}>
      <InfoList>
        <InfoRow
          label="Account ID"
          value={derivedAccountId(profile.user_id, profile.role)}
        />
        {profile.designation ? (
          <InfoRow label="Designation" value={profile.designation} />
        ) : null}
        {profile.joined_on ? (
          <InfoRow
            label="Joining Date"
            value={formatCalendarDate(profile.joined_on)}
          />
        ) : null}
        {profile.account_created_at ? (
          <InfoRow
            label="Account Created"
            value={formatCalendarDate(profile.account_created_at)}
          />
        ) : null}
        {personTypeLabel(profile.person_type) ? (
          <InfoRow
            label="Employment Type"
            value={personTypeLabel(profile.person_type)}
          />
        ) : null}
      </InfoList>
    </SchoolersCard>
  );
}

type RoleRow = [string, string | null | undefined];

interface RoleVariantConfig {
  title: string;
  subtitle: string;
  note: string | null;
  rows: (profile: MyProfile) => RoleRow[];
}

const ROLE_VARIANTS: Record<string, RoleVariantConfig> = {
  admin: {
    title: 'Administrative Information',
    subtitle: "Your school's record, shown here read-only.",
    note: 'The school name, contact numbers and address are edited from the school record. Ask the platform administrator if something is wrong.',
    rows: profile => [
      ['School', profile.school_name],
      ['Role', roleLabel(profile.role)],
      ['Email Address', profile.email],
      ['Phone Number', profile.phone],
      ['Address', profile.address],
      ['Account Status', profile.account_status],
      ['Account Created', formatCalendarDate(profile.account_created_at)],
    ],
  },
  subadmin: {
    title: 'Role & Permissions',
    subtitle: 'Sub-Admin accounts share the school admin portal.',
    note: 'Account status, role and school assignment are managed by the school admin. You can update your own personal and sign-in details here.',
    rows: profile => [
      ['Role', roleLabel(profile.role)],
      ['School', profile.school_name],
      ['Email Address', profile.email],
      ['Account Status', profile.account_status],
      ['Account Created', formatCalendarDate(profile.account_created_at)],
    ],
  },
  master: {
    title: 'Platform Access',
    subtitle: 'This account operates across every school.',
    note: 'Platform accounts are not tied to a school. The account itself and its access level are managed outside the school portal.',
    rows: profile => [
      ['Role', roleLabel(profile.role)],
      ['Scope', 'Platform-wide'],
      ['Username', profile.username],
      ['Email Address', profile.email],
      ['Account Status', profile.account_status],
      ['Account Created', formatCalendarDate(profile.account_created_at)],
    ],
  },
  submaster: {
    title: 'Delegated Access',
    subtitle: 'Sub-Master access is granted by the Master Admin.',
    note: 'Delegated access covers the schools surface but not privileged account management, which stays with the Master Admin.',
    rows: profile => [
      ['Role', roleLabel(profile.role)],
      ['Scope', 'Platform-wide'],
      ['School Access', 'All schools'],
      ['Email Address', profile.email],
      ['Account Status', profile.account_status],
      ['Account Created', formatCalendarDate(profile.account_created_at)],
    ],
  },
};

const FALLBACK_ROLE_VARIANT: RoleVariantConfig = {
  title: 'Role Information',
  subtitle: 'Role details are maintained by your school admin.',
  note: null,
  rows: profile => [
    ['Role', roleLabel(profile.role)],
    ['School', profile.school_name],
    ['Email Address', profile.email],
    ['Account Status', profile.account_status],
    ['Account Created', formatCalendarDate(profile.account_created_at)],
  ],
};

export interface RoleInformationCardProps {
  profile: MyProfile;
}

export function RoleInformationCard({
  profile,
}: RoleInformationCardProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const config = ROLE_VARIANTS[profile.role] ?? FALLBACK_ROLE_VARIANT;
  const rows = config
    .rows(profile)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');

  return (
    <SchoolersCard title={config.title} subtitle={config.subtitle}>
      <InfoList>
        {rows.map(([label, value]) => (
          <InfoRow key={label} label={label} value={value} />
        ))}
      </InfoList>
      {config.note ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            lineHeight: typography.sizes.meta * typography.lineHeights.body,
            marginTop: spacing.space3,
          }}>
          {config.note}
        </Text>
      ) : null}
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  identityText: {
    flex: 1,
    marginLeft: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 14,
  },
  actionButton: {
    marginRight: 8,
    marginBottom: 4,
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childBody: {
    flex: 1,
    marginLeft: 12,
  },
  emptyWrap: {
    paddingVertical: 12,
  },
});
