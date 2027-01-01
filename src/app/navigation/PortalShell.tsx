import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {
  Bell,
  GraduationCap,
  Home,
  LayoutGrid,
  Megaphone,
  UserRound,
} from 'lucide-react-native';
import {useAuth} from '@/app/providers/AuthProvider';
import {resolveMediaUrl} from '@/core/api/client';
import {displayNameForUser} from '@/core/auth/authTypes';
import {ROLE_LABELS} from '@/core/auth/roles';
import {
  SchoolersAppHeader,
  SchoolersNavigationDrawer,
  useTheme,
  type DrawerIdentity,
  type DrawerItem,
} from '@/design-system';
import {
  getAvailableModules,
  type PortalDefinition,
  type PortalModuleDefinition,
} from './portalRegistry';
import type {PortalStackParamList} from './types';

export interface PortalShellProps {
  portal: PortalDefinition;
  children: React.ReactNode;
  /** Active stack route; drives the drawer highlight and header title. */
  activeRoute?: keyof PortalStackParamList;
  /** Navigates back to the portal home screen. */
  onPressHome?: () => void;
  /** Called with an implemented module when it is selected in the drawer. */
  onSelectModule?: (module: PortalModuleDefinition) => void;
}

function moduleIcon(
  module: PortalModuleDefinition,
  color: string,
): React.ReactNode {
  switch (module.screen) {
    case 'Profile':
      return <UserRound size={18} color={color} />;
    case 'Announcements':
    case 'TeacherCommunication':
    case 'TeacherBroadcasts':
      return <Megaphone size={18} color={color} />;
    case 'Notifications':
    case 'ParentNotificationPreferences':
    case 'ParentCommunication':
    case 'AdminNotifications':
      return <Bell size={18} color={color} />;
    case 'TeacherMarks':
    case 'ParentMarks':
      return <GraduationCap size={18} color={color} />;
    default:
      return <LayoutGrid size={18} color={color} />;
  }
}

/**
 * Shared authenticated chrome: app header, slide-in navigation drawer and the
 * portal screen area. Only modules marked `implemented` in the registry are
 * ever listed in the drawer.
 */
export function PortalShell({
  portal,
  children,
  activeRoute,
  onPressHome,
  onSelectModule,
}: PortalShellProps): React.JSX.Element {
  const {colors} = useTheme();
  const {user, signOut} = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) {
    return <View style={{flex: 1, backgroundColor: colors.surface}} />;
  }

  const availableModules = getAvailableModules(
    portal,
    user.role,
    user.features,
  );
  const activeModule = availableModules.find(module =>
    module.screen === activeRoute ||
    (module.screen === 'TeacherMarks' && activeRoute === 'TeacherMarksEntry'),
  );
  const isHomeActive = !activeModule;
  const headerTitle = activeModule?.label ?? portal.homeTitle;

  const items: DrawerItem[] = [
    {
      key: 'home',
      label: portal.homeTitle,
      icon: <Home size={18} color={colors.accent} />,
      active: isHomeActive,
      onPress: () => {
        setDrawerOpen(false);
        onPressHome?.();
      },
    },
    ...availableModules.map(module => ({
      key: module.key,
      label: module.label,
      icon: moduleIcon(module, colors.accent),
      active: activeModule?.key === module.key,
      onPress: () => {
        setDrawerOpen(false);
        onSelectModule?.(module);
      },
    })),
  ];

  const identity: DrawerIdentity = {
    schoolName: user.schoolName,
    schoolLogoUri: resolveMediaUrl(user.schoolLogoUrl) || null,
    displayName: displayNameForUser(user),
    roleLabel: ROLE_LABELS[user.role],
    username: user.username,
  };

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setDrawerOpen(false);
    }
  };

  return (
    <View style={[styles.root, {backgroundColor: colors.surface}]}>
      <SchoolersAppHeader
        testID="portal-app-header"
        title={headerTitle}
        subtitle={user.schoolName?.trim() || ROLE_LABELS[user.role]}
        onMenuPress={() => setDrawerOpen(true)}
      />
      <View style={styles.content}>{children}</View>
      <SchoolersNavigationDrawer
        testID="portal-navigation-drawer"
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        identity={identity}
        items={items}
        onSignOut={() => {
          void handleSignOut();
        }}
        signingOut={signingOut}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
