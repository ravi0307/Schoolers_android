import React, {useCallback} from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAuth} from '@/app/providers/AuthProvider';
import {ParentAnnouncementsScreen} from '@/features/announcements';
import {
  ParentCommunicationOverviewScreen,
  TeacherCommunicationOverviewScreen,
} from '@/features/communication';
import {
  AdminNotificationsScreen,
  ParentNotificationPreferencesScreen,
  ParentNotificationsScreen,
  TeacherNotificationsScreen,
} from '@/features/notifications';
import {PortalHomeScreen} from '@/features/portal/PortalHomeScreen';
import {ProfileScreen} from '@/features/profile';
import {
  AdminClassesScreen,
  AdminHolidaysScreen,
  AdminSubjectsScreen,
} from '@/features/academics';
import {AdminStudentsScreen} from '@/features/students';
import {AdminStaffScreen} from '@/features/staff';
import {
  AdminBroadcastScreen,
  TeacherBroadcastsScreen,
} from '@/features/broadcast';
import {
  TeacherMarksDashboardScreen,
  TeacherMarksEntryScreen,
} from '@/features/marks';
import {ParentMarksScreen} from '@/features/parent-marks';
import {ParentAttendanceScreen} from '@/features/attendance';
import {AdminLeaveScreen, ParentLeaveScreen} from '@/features/leave';
import {TeacherAttendanceScreen} from '@/features/attendance/screens/TeacherAttendanceScreen';
import {AdminAttendanceScreen} from '@/features/attendance/screens/AdminAttendanceScreen';
import {
  AdminTimetableScreen,
  ParentTimetableScreen,
  TeacherTimetableScreen,
} from '@/features/timetable';
import {useTheme} from '@/design-system';
import {PortalShell} from './PortalShell';
import {getPortalForRole, type PortalDefinition} from './portalRegistry';
import type {PortalStackParamList} from './types';

const Stack = createNativeStackNavigator<PortalStackParamList>();

interface PortalLayoutProps {
  children: React.ReactNode;
  route: {name: keyof PortalStackParamList};
  navigation: {navigate: (name: keyof PortalStackParamList) => void};
}

function PortalStack({
  portal,
}: {
  portal: PortalDefinition;
}): React.JSX.Element {
  const {colors} = useTheme();

  // Stable layout reference: the shell renders the portal chrome around
  // every screen in this stack without remounting on navigation changes.
  const screenLayout = useCallback(
    ({children, route, navigation}: PortalLayoutProps) => (
      <PortalShell
        portal={portal}
        activeRoute={route.name}
        onPressHome={() => navigation.navigate('PortalHome')}
        onSelectModule={module => {
          if (module.screen) {
            navigation.navigate(module.screen);
          }
        }}>
        {children}
      </PortalShell>
    ),
    [portal],
  );

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {backgroundColor: colors.surface},
      }}
      screenLayout={screenLayout}>
      <Stack.Screen name="PortalHome" component={PortalHomeScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      {portal.key === 'parent' ? (
        <>
          <Stack.Screen
            name="Announcements"
            component={ParentAnnouncementsScreen}
          />
          <Stack.Screen
            name="Notifications"
            component={ParentNotificationsScreen}
          />
          <Stack.Screen
            name="ParentNotificationPreferences"
            component={ParentNotificationPreferencesScreen}
          />
          <Stack.Screen
            name="ParentCommunication"
            component={ParentCommunicationOverviewScreen}
          />
          <Stack.Screen
            name="ParentAttendance"
            component={ParentAttendanceScreen}
          />
          <Stack.Screen
            name="ParentTimetable"
            component={ParentTimetableScreen}
          />
          <Stack.Screen name="ParentLeave" component={ParentLeaveScreen} />
          <Stack.Screen name="ParentMarks" component={ParentMarksScreen} />
        </>
      ) : null}
      {portal.key === 'teacher' ? (
        <>
          <Stack.Screen
            name="Notifications"
            component={TeacherNotificationsScreen}
          />
          <Stack.Screen
            name="TeacherCommunication"
            component={TeacherCommunicationOverviewScreen}
          />
          <Stack.Screen
            name="TeacherAttendance"
            component={TeacherAttendanceScreen}
          />
          <Stack.Screen
            name="TeacherMarks"
            component={TeacherMarksDashboardScreen}
          />
          <Stack.Screen
            name="TeacherMarksEntry"
            component={TeacherMarksEntryScreen}
          />
          <Stack.Screen
            name="TeacherTimetable"
            component={TeacherTimetableScreen}
          />
          <Stack.Screen
            name="TeacherBroadcasts"
            component={TeacherBroadcastsScreen}
          />
        </>
      ) : null}
      {portal.key === 'admin' ? (
        <>
          <Stack.Screen
            name="AdminAttendance"
            component={AdminAttendanceScreen}
          />
          <Stack.Screen
            name="AdminTimetable"
            component={AdminTimetableScreen}
          />
          <Stack.Screen name="AdminLeave" component={AdminLeaveScreen} />
          <Stack.Screen name="AdminClasses" component={AdminClassesScreen} />
          <Stack.Screen name="AdminHolidays" component={AdminHolidaysScreen} />
          <Stack.Screen name="AdminSubjects" component={AdminSubjectsScreen} />
          <Stack.Screen name="AdminStudents" component={AdminStudentsScreen} />
          <Stack.Screen name="AdminStaff" component={AdminStaffScreen} />
          <Stack.Screen
            name="AdminBroadcast"
            component={AdminBroadcastScreen}
          />
          <Stack.Screen
            name="AdminNotifications"
            component={AdminNotificationsScreen}
          />
        </>
      ) : null}
    </Stack.Navigator>
  );
}

/**
 * Authenticated portal navigation. The role's portal definition decides the
 * home title and which modules are exposed. `screenLayout` keeps the shared
 * header/drawer around every screen in the stack.
 */
export function PortalNavigator(): React.JSX.Element | null {
  const {user} = useAuth();
  if (!user) {
    return null;
  }
  return <PortalStack portal={getPortalForRole(user.role)} />;
}
