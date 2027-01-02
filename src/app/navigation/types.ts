/** Route param lists for the root navigators. */

import type {TeacherBroadcastsParams} from '@/features/broadcast/types';
import type {TeacherMarksEntryParams} from '@/features/marks/types';

export type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: undefined;
};

export type SplashStackParamList = {
  Splash: undefined;
};

export type PortalStackParamList = {
  PortalHome: undefined;
  Profile: undefined;
  Announcements: undefined;
  Notifications: undefined;
  ParentNotificationPreferences: undefined;
  ParentCommunication: undefined;
  TeacherCommunication: undefined;
  TeacherBroadcasts: TeacherBroadcastsParams | undefined;
  ParentAttendance: undefined;
  ParentTimetable: undefined;
  ParentLeave: undefined;
  ParentMarks: undefined;
  TeacherAttendance: undefined;
  TeacherMarks: undefined;
  TeacherMarksEntry: TeacherMarksEntryParams;
  TeacherTimetable: undefined;
  AdminClasses: undefined;
  AdminAttendance: undefined;
  AdminTimetable: undefined;
  AdminHolidays: undefined;
  AdminSubjects: undefined;
  AdminStudents: undefined;
  AdminStaff: undefined;
  AdminBroadcast: undefined;
  AdminNotifications: undefined;
  AdminLeave: undefined;
};

/** Native screens reachable from the portal drawer (home is separate). */
export type PortalModuleScreen = Exclude<keyof PortalStackParamList, 'PortalHome'>;
