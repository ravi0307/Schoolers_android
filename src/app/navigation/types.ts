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
  ParentAttendance: undefined;
  ParentLeave: undefined;
  TeacherAttendance: undefined;
  AdminAttendance: undefined;
  AdminLeave: undefined;
};

/** Native screens reachable from the portal drawer (home is separate). */
export type PortalModuleScreen = Exclude<keyof PortalStackParamList, 'PortalHome'>;
