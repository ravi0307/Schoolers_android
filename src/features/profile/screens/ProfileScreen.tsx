import React, {useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {useAuth} from '@/app/providers/AuthProvider';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersErrorState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {
  AccountSecurityCard,
  ChildrenCard,
  ContactInformationCard,
  PersonalInformationCard,
  ProfessionalInformationCard,
  ProfileSummaryCard,
  RoleInformationCard,
} from '../components/ProfileCards';
import {ChangePasswordSheet} from '../components/ChangePasswordSheet';
import {EditProfileSheet} from '../components/EditProfileSheet';
import {
  ALL_EDITABLE_ORDER,
  CONTACT_FIELD_ORDER,
  PERSONAL_FIELD_ORDER,
  STAFF_ROLES,
  pageDescription,
  type ProfileField,
} from '../fields';
import {useMyProfile} from '../hooks';

type SheetKey = 'profile' | 'personal' | 'contact' | 'password' | null;

interface Notice {
  tone: FormBannerTone;
  message: string;
}

interface EditSheetConfig {
  title: string;
  subtitle?: string;
  order: readonly ProfileField[];
}

const EDIT_SHEETS: Record<'profile' | 'personal' | 'contact', EditSheetConfig> = {
  profile: {
    title: 'Edit profile',
    order: ALL_EDITABLE_ORDER,
  },
  personal: {
    title: 'Edit personal information',
    subtitle: 'These details appear on your own profile only.',
    order: PERSONAL_FIELD_ORDER,
  },
  contact: {
    title: 'Edit contact information',
    subtitle: 'Keep your contact numbers and address up to date.',
    order: CONTACT_FIELD_ORDER,
  },
};

/**
 * Card-based My Profile for every portal role. Identity and edit rights come
 * from `GET /auth/me/profile`; only server-advertised editable fields are
 * offered for editing.
 */
export function ProfileScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const {user, retryMe} = useAuth();
  const profileQuery = useMyProfile();
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const profile = profileQuery.data;
  const role = profile?.role || user?.role || '';
  const isParent = role === 'parent';
  const isStaff = STAFF_ROLES.has(role);

  const handleSaved = () => {
    setNotice({tone: 'success', message: 'Your profile has been updated'});
    void retryMe();
  };

  const handlePasswordChanged = () => {
    setNotice({tone: 'success', message: 'Your password has been changed.'});
  };

  const closeSheet = () => setSheet(null);

  const editSheetKey = sheet === 'profile' || sheet === 'personal' || sheet === 'contact' ? sheet : null;

  return (
    <View testID="profile-screen" style={[styles.root, {backgroundColor: colors.surface}]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{
          padding: spacing.space4,
          paddingBottom: spacing.space8,
        }}
        keyboardShouldPersistTaps="handled">
        <View style={{marginBottom: spacing.space4}}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: typography.sizes.pageTitle,
              fontWeight: typography.weights.extrabold,
            }}>
            My Profile
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              marginTop: spacing.space1,
            }}>
            {pageDescription(role)}
          </Text>
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space4}}>
            <FormBanner
              testID="profile-notice-banner"
              message={notice.message}
              tone={notice.tone}
            />
          </View>
        ) : null}

        {profileQuery.isLoading ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 14,
              padding: spacing.space5,
            }}>
            <SchoolersLoader label="Loading your profile…" testID="profile-loader" />
          </View>
        ) : profileQuery.isError ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 14,
              padding: spacing.space3,
            }}>
            <SchoolersErrorState
              testID="profile-error-state"
              title="Couldn't load your profile"
              message={apiErrorMessage(profileQuery.error)}
              onRetry={() => {
                void profileQuery.refetch();
              }}
            />
          </View>
        ) : profile ? (
          <View>
            <View style={{marginBottom: spacing.space4}}>
              <ProfileSummaryCard
                profile={profile}
                onEditProfile={() => {
                  setNotice(null);
                  setSheet('profile');
                }}
                onChangePassword={() => {
                  setNotice(null);
                  setSheet('password');
                }}
              />
            </View>

            <View style={{marginBottom: spacing.space4}}>
              <PersonalInformationCard
                profile={profile}
                onEdit={() => {
                  setNotice(null);
                  setSheet('personal');
                }}
              />
            </View>

            {isParent ? (
              <View style={{marginBottom: spacing.space4}}>
                <ChildrenCard />
              </View>
            ) : isStaff ? (
              <View style={{marginBottom: spacing.space4}}>
                <ProfessionalInformationCard
                  profile={profile}
                  subtitle={
                    role === 'pilot'
                      ? 'Pilot details are maintained on the staff record by your school admin.'
                      : 'Employment details are maintained by your school admin.'
                  }
                />
              </View>
            ) : (
              <View style={{marginBottom: spacing.space4}}>
                <RoleInformationCard profile={profile} />
              </View>
            )}

            <View style={{marginBottom: spacing.space4}}>
              <ContactInformationCard
                profile={profile}
                onEdit={() => {
                  setNotice(null);
                  setSheet('contact');
                }}
              />
            </View>

            <AccountSecurityCard
              profile={profile}
              onChangePassword={() => {
                setNotice(null);
                setSheet('password');
              }}
            />
          </View>
        ) : null}
      </ScrollView>

      {editSheetKey && profile ? (
        <EditProfileSheet
          visible
          profile={profile}
          order={EDIT_SHEETS[editSheetKey].order}
          title={EDIT_SHEETS[editSheetKey].title}
          subtitle={EDIT_SHEETS[editSheetKey].subtitle}
          onClose={closeSheet}
          onSaved={handleSaved}
        />
      ) : null}

      <ChangePasswordSheet
        visible={sheet === 'password'}
        onClose={closeSheet}
        onSaved={handlePasswordChanged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
