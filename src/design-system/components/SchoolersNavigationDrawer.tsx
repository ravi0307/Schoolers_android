import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {GraduationCap, LogOut, X} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../theme';
import {SchoolersAvatar} from './SchoolersAvatar';

export interface DrawerIdentity {
  schoolName?: string | null;
  schoolLogoUri?: string | null;
  displayName?: string | null;
  roleLabel: string;
  username?: string | null;
}

export interface DrawerItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  badge?: string;
  onPress: () => void;
}

export interface SchoolersNavigationDrawerProps {
  visible: boolean;
  onClose: () => void;
  identity: DrawerIdentity;
  items: DrawerItem[];
  onSignOut: () => void;
  signingOut?: boolean;
  testID?: string;
}

/** Slide-in dark navigation drawer with identity header and sign-out. */
export function SchoolersNavigationDrawer({
  visible,
  onClose,
  identity,
  items,
  onSignOut,
  signingOut = false,
  testID,
}: SchoolersNavigationDrawerProps): React.JSX.Element {
  const {colors, layout, radii, spacing, typography} = useTheme();
  const insets = useSafeAreaInsets();
  const schoolName = identity.schoolName?.trim() || 'Schoolers';
  const displayName =
    identity.displayName?.trim() || identity.username?.trim() || identity.roleLabel;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          style={[styles.backdrop, {backgroundColor: colors.overlayStrong}]}
          onPress={onClose}
          accessibilityLabel="Close navigation menu"
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              width: layout.drawerWidth,
              maxWidth: '86%',
              backgroundColor: colors.background,
              paddingTop: insets.top + spacing.space4,
              paddingBottom: insets.bottom + spacing.space4,
            },
          ]}>
          <View style={styles.topRow}>
            <View
              style={[
                styles.brandMark,
                {backgroundColor: colors.ghostSurfaceOnDark, borderRadius: radii.md},
              ]}>
              {identity.schoolLogoUri ? (
                <SchoolersAvatar
                  uri={identity.schoolLogoUri}
                  name={schoolName}
                  size={40}
                  backgroundColor="transparent"
                />
              ) : (
                <GraduationCap size={24} color={colors.accent} />
              )}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close navigation menu"
              hitSlop={8}
              style={[
                styles.closeButton,
                {backgroundColor: colors.ghostSurfaceOnDark, borderRadius: radii.full},
              ]}>
              <X size={18} color={colors.textOnDark} />
            </Pressable>
          </View>

          <Text
            numberOfLines={2}
            style={{
              color: colors.textOnDark,
              fontSize: typography.sizes.lg,
              fontWeight: typography.weights.bold,
              marginTop: spacing.space3,
            }}>
            {schoolName}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              color: colors.textMutedOnDark,
              fontSize: typography.sizes.sm,
              marginTop: 2,
            }}>
            {displayName}
          </Text>
          <View
            style={[
              styles.roleBadge,
              {
                backgroundColor: colors.ghostSurfaceOnDark,
                borderColor: colors.ghostBorderOnDark,
                borderRadius: radii.full,
                marginTop: spacing.space2,
              },
            ]}>
            <Text
              style={{
                color: colors.accent,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              {identity.roleLabel}
            </Text>
          </View>

          <ScrollView
            style={styles.items}
            contentContainerStyle={{paddingTop: spacing.space4}}
            showsVerticalScrollIndicator={false}>
            {items.map(item => {
              const isActive = Boolean(item.active);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    onClose();
                    item.onPress();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{selected: isActive}}
                  style={({pressed}) => [
                    styles.item,
                    {
                      borderRadius: radii.md,
                      backgroundColor: isActive
                        ? colors.ghostHoverOnDark
                        : pressed
                        ? colors.ghostSurfaceOnDark
                        : 'transparent',
                    },
                  ]}>
                  {item.icon ? <View style={styles.itemIcon}>{item.icon}</View> : null}
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      color: isActive ? colors.white : colors.textOnDark,
                      fontSize: typography.sizes.body,
                      fontWeight: isActive
                        ? typography.weights.bold
                        : typography.weights.medium,
                    }}>
                    {item.label}
                  </Text>
                  {item.badge ? (
                    <View
                      style={[
                        styles.itemBadge,
                        {backgroundColor: colors.accent, borderRadius: radii.full},
                      ]}>
                      <Text
                        style={{
                          color: colors.background,
                          fontSize: 11,
                          fontWeight: typography.weights.bold,
                        }}>
                        {item.badge}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={[
              styles.footer,
              {borderTopColor: colors.overlaySoft, paddingTop: spacing.space3},
            ]}>
            <Pressable
              onPress={onSignOut}
              disabled={signingOut}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              accessibilityState={{disabled: signingOut, busy: signingOut}}
              style={({pressed}) => [
                styles.item,
                {
                  borderRadius: radii.md,
                  backgroundColor: pressed
                    ? colors.ghostSurfaceOnDark
                    : 'transparent',
                  opacity: signingOut ? 0.6 : 1,
                },
              ]}>
              <View style={styles.itemIcon}>
                <LogOut size={18} color={colors.accent} />
              </View>
              <Text
                style={{
                  color: colors.textOnDark,
                  fontSize: typography.sizes.body,
                  fontWeight: typography.weights.semibold,
                }}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  panel: {
    height: '100%',
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  closeButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  items: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 4,
  },
  itemIcon: {
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBadge: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    alignItems: 'center',
  },
  footer: {
    borderTopWidth: 1,
    marginTop: 8,
  },
});
