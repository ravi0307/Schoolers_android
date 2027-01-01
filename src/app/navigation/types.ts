/** Route param lists for the root navigators. */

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
  ParentAttendance: undefined;
  ParentTimetable: undefined;
  ParentLeave: undefined;
  TeacherAttendance: undefined;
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
