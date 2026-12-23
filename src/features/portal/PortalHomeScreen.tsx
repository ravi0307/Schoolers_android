import React, {useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Building2, LogOut, Mail, User as UserIcon} from 'lucide-react-native';
import {useAuth} from '@/app/providers/AuthProvider';
import {getPortalForRole} from '@/app/navigation/portalRegistry';
import {resolveMediaUrl} from '@/core/api/client';
import {displayNameForUser} from '@/core/auth/authTypes';
import {
  FEATURE_KEYS,
  FEATURE_LABELS,
} from '@/core/auth/features';
import {ROLE_LABELS} from '@/core/auth/roles';
import {
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersErrorState,
  useTheme,
} from '@/design-system';

interface DetailRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function DetailRow({icon, label, value}: DetailRowProps): React.JSX.Element {
  const {colors, typography} = useTheme();
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}>{icon}</View>
      <View style={styles.detailText}>
        <Text style={{color: colors.textMuted, fontSize: typography.sizes.meta}}>
          {label}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: colors.text,
            fontSize: typography.sizes.sm,
            fontWeight: typography.weights.semibold,
            marginTop: 1,
          }}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/**
 * Role-agnostic portal home. It shows only real signed-in identity, school
 * branding and feature data from `/auth/me`; module-specific home screens
 * replace/extend this content as each module is implemented.
 */
export function PortalHomeScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const {user, meStatus, retryMe, signOut} = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) {
    return <View style={{flex: 1, backgroundColor: colors.surface}} />;
  }

  const portal = getPortalForRole(user.role);
  const roleLabel = ROLE_LABELS[user.role];
  const displayName = displayNameForUser(user);
  const schoolName = user.schoolName?.trim() || 'Schoolers';
  const logoUri = resolveMediaUrl(user.schoolLogoUrl) || null;
  const featureKeys = user.features
    ? FEATURE_KEYS.filter(
        key => typeof user.features?.[key] === 'boolean',
      )
    : [];

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScrollView
      testID="portal-home-scroll"
      style={{flex: 1, backgroundColor: colors.surface}}
      contentContainerStyle={{
        padding: spacing.space4,
        paddingBottom: spacing.space8,
      }}>
      {meStatus === 'error' ? (
        <SchoolersCard style={{marginBottom: spacing.space4}}>
          <SchoolersErrorState
            testID="portal-me-error"
            title="Couldn't refresh your account details"
            message="Showing your last saved sign-in details. Check your connection and try again."
            onRetry={() => {
              void retryMe();
            }}
          />
        </SchoolersCard>
      ) : null}

      <SchoolersCard style={{marginBottom: spacing.space4}}>
        <View style={styles.identityRow}>
          <SchoolersAvatar uri={logoUri} name={schoolName} size={56} />
          <View style={styles.identityText}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              {schoolName}
            </Text>
            <Text
              numberOfLines={2}
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
                marginTop: 2,
              }}>
              {displayName}
            </Text>
            <SchoolersBadge
              testID="portal-role-badge"
              label={`${roleLabel} Portal`}
              tone="primary"
              size="sm"
              style={{marginTop: spacing.space2}}
            />
          </View>
        </View>

        <View
          style={[
            styles.divider,
            {backgroundColor: colors.borderSoft, marginVertical: spacing.space4},
          ]}
        />

        <DetailRow
          icon={<UserIcon size={16} color={colors.primary} />}
          label="Username"
          value={user.username || '—'}
        />
        <DetailRow
          icon={<Mail size={16} color={colors.primary} />}
          label="Email"
          value={user.email || 'Not provided'}
        />
        {user.schoolName ? (
          <DetailRow
            icon={<Building2 size={16} color={colors.primary} />}
            label="School"
            value={user.schoolName}
          />
        ) : null}

        {meStatus === 'loading' ? (
          <View style={styles.refreshingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                marginLeft: spacing.space2,
              }}>
              Refreshing account details…
            </Text>
          </View>
        ) : null}
      </SchoolersCard>

      {featureKeys.length > 0 ? (
        <SchoolersCard
          title="School features"
          subtitle="Provided for your account by the server"
          style={{marginBottom: spacing.space4}}>
          {featureKeys.map(key => {
            const enabled = user.features?.[key] === true;
            return (
              <View key={key} style={styles.featureRow}>
                <Text
                  style={{
                    flex: 1,
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {FEATURE_LABELS[key]}
                </Text>
                <SchoolersBadge
                  label={enabled ? 'Enabled' : 'Disabled'}
                  tone={enabled ? 'success' : 'neutral'}
                  size="sm"
                />
              </View>
            );
          })}
          {user.markingSystem ? (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                marginTop: spacing.space2,
              }}>
              Marking system: {user.markingSystem}
            </Text>
          ) : null}
        </SchoolersCard>
      ) : null}

      <SchoolersCard
        title="Your portal"
        style={{marginBottom: spacing.space5}}>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
          }}>
          You're signed in to the {roleLabel} portal. The sections for your
          portal will appear in the navigation menu as they become available on
          Android.
        </Text>
        <Text
          style={{
            color: colors.textSubtle,
            fontSize: typography.sizes.meta,
            marginTop: spacing.space2,
          }}>
          {portal.homeTitle} · {roleLabel}
        </Text>
      </SchoolersCard>

      <SchoolersButton
        testID="portal-sign-out-button"
        label={signingOut ? 'Signing out…' : 'Sign Out'}
        variant="outline"
        fullWidth
        loading={signingOut}
        disabled={signingOut}
        leftIcon={<LogOut size={16} color={colors.primary} />}
        onPress={() => {
          void handleSignOut();
        }}
      />
    </ScrollView>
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
  divider: {
    height: 1,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  detailIcon: {
    width: 28,
    alignItems: 'flex-start',
  },
  detailText: {
    flex: 1,
  },
  refreshingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
});
