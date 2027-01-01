import {
  isFeatureEnabled,
  type FeatureFlags,
  type FeatureKey,
} from '@/core/auth/features';
import type {UserRole} from '@/core/auth/roles';
import type {PortalModuleScreen} from './types';

/**
 * Role-based portal registry. It mirrors the web frontend's role routes
 * (schoolers_frontend/src/App.jsx) so the parity matrix has one source of
 * truth. A module is only rendered in Android navigation once its native
 * screen exists and its status is flipped to `implemented` — no placeholder
 * screens or dead menu links.
 */

export type PortalKey =
  | 'parent'
  | 'teacher'
  | 'staff'
  | 'admin'
  | 'pilot'
  | 'master';

export type ModuleStatus = 'planned' | 'implemented';

export interface PortalModuleDefinition {
  key: string;
  label: string;
  /** Web route this module maps to (parity reference). */
  webRoute: string;
  /** Backend feature flag(s); any listed flag enables the module. */
  feature?: FeatureKey | FeatureKey[];
  /** Roles excluded from a shared portal (e.g. Sub-Master vs Master). */
  excludedRoles?: UserRole[];
  /** Native stack screen that renders this module (required once implemented). */
  screen?: PortalModuleScreen;
  status: ModuleStatus;
}

export interface PortalDefinition {
  key: PortalKey;
  /** Portal home title used by the web app for this role. */
  homeTitle: string;
  modules: PortalModuleDefinition[];
}

const PORTALS: Record<PortalKey, PortalDefinition> = {
  parent: {
    key: 'parent',
    homeTitle: 'Home',
    modules: [
      {key: 'vehicle-status', label: 'Vehicle Status', webRoute: '/parent/vehicle-status', status: 'planned'},
      {key: 'trips', label: 'Trip History', webRoute: '/parent/trips', status: 'planned'},
      {key: 'attendance', label: 'Attendance', webRoute: '/parent/attendance', status: 'implemented', screen: 'ParentAttendance'},
      {key: 'timetable', label: 'Timetable', webRoute: '/parent/timetable', status: 'implemented', screen: 'ParentTimetable'},
      {key: 'marks', label: 'Marks', webRoute: '/parent/marks', status: 'implemented', screen: 'ParentMarks'},
      {key: 'report', label: 'Report Card', webRoute: '/parent/report', status: 'planned'},
      {key: 'exams', label: 'Exam Schedule', webRoute: '/parent/exams', status: 'planned'},
      {key: 'performance', label: 'Performance', webRoute: '/parent/performance', status: 'planned'},
      {key: 'leave', label: 'Leave', webRoute: '/parent/leave', status: 'implemented', screen: 'ParentLeave'},
      {key: 'barter', label: 'Barter', webRoute: '/parent/barter', status: 'planned'},
      {key: 'gallery', label: 'Gallery', webRoute: '/parent/gallery', status: 'planned'},
      {key: 'communication', label: 'Communication', webRoute: '/parent/communication', status: 'implemented', screen: 'ParentCommunication'},
      {key: 'announcements', label: 'Announcements', webRoute: '/parent/announcements', status: 'implemented', screen: 'Announcements'},
      {key: 'notifications', label: 'Notifications', webRoute: '/parent/notifications', status: 'implemented', screen: 'Notifications'},
      {key: 'notification-preferences', label: 'Notification Preferences', webRoute: '/parent/notification-preferences', status: 'implemented', screen: 'ParentNotificationPreferences'},
      {key: 'profile', label: 'My Profile', webRoute: '/parent/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
  teacher: {
    key: 'teacher',
    homeTitle: 'Dashboard',
    modules: [
      {key: 'workspace', label: 'Workspace', webRoute: '/teacher/workspace', status: 'planned'},
      {key: 'classes', label: 'Classes', webRoute: '/teacher/classes', status: 'planned'},
      {key: 'students', label: 'Student Directory', webRoute: '/teacher/students', status: 'planned'},
      {key: 'attendance', label: 'Attendance', webRoute: '/teacher/academics/attendance', status: 'implemented', screen: 'TeacherAttendance'},
      {key: 'marks', label: 'Marks & Examinations', webRoute: '/teacher/academics/marks', status: 'implemented', screen: 'TeacherMarks'},
      {key: 'timetable', label: 'Timetable', webRoute: '/teacher/timetable', status: 'implemented', screen: 'TeacherTimetable'},
      {key: 'broadcasts', label: 'Broadcasts', webRoute: '/teacher/broadcasts', status: 'implemented', screen: 'TeacherBroadcasts'},
      {key: 'communication', label: 'Communication', webRoute: '/teacher/communication', status: 'implemented', screen: 'TeacherCommunication'},
      {key: 'gallery', label: 'Gallery', webRoute: '/teacher/gallery', status: 'planned'},
      {key: 'resources', label: 'Resources', webRoute: '/teacher/resources', status: 'planned'},
      {key: 'reports', label: 'My Reports', webRoute: '/teacher/reports', status: 'planned'},
      {key: 'notifications', label: 'Notifications', webRoute: '/teacher/notifications', status: 'implemented', screen: 'Notifications'},
      {key: 'profile', label: 'My Profile', webRoute: '/teacher/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
  staff: {
    key: 'staff',
    homeTitle: 'Broadcast',
    modules: [
      {key: 'gallery', label: 'Gallery', webRoute: '/staff/gallery', status: 'planned'},
      {key: 'report', label: 'Report', webRoute: '/staff/report', status: 'planned'},
      {key: 'profile', label: 'My Profile', webRoute: '/staff/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
  admin: {
    key: 'admin',
    homeTitle: 'Dashboard',
    modules: [
      {key: 'classes', label: 'Classes', webRoute: '/admin/classes', status: 'implemented', screen: 'AdminClasses'},
      {key: 'attendance', label: 'Attendance', webRoute: '/admin/attendance', status: 'implemented', screen: 'AdminAttendance'},
      {key: 'timetable', label: 'Timetable', webRoute: '/admin/timetable', status: 'implemented', screen: 'AdminTimetable'},
      {key: 'holidays', label: 'Holidays', webRoute: '/admin/holidays', status: 'implemented', screen: 'AdminHolidays'},
      {key: 'subjects', label: 'Subjects', webRoute: '/admin/subjects', status: 'implemented', screen: 'AdminSubjects'},
      {key: 'gallery', label: 'Gallery', webRoute: '/admin/gallery', status: 'planned'},
      {key: 'broadcast', label: 'Broadcast', webRoute: '/admin/broadcast', status: 'implemented', screen: 'AdminBroadcast'},
      {key: 'students', label: 'Students', webRoute: '/admin/students', status: 'implemented', screen: 'AdminStudents'},
      {key: 'staff', label: 'Staff', webRoute: '/admin/staff', status: 'implemented', screen: 'AdminStaff'},
      {key: 'routes', label: 'Routes', webRoute: '/admin/routes', feature: 'route_enabled', status: 'planned'},
      {key: 'vehicle-monitoring', label: 'Vehicle Monitoring', webRoute: '/admin/vehicle-monitoring', feature: 'route_enabled', status: 'planned'},
      {key: 'trips', label: 'Trip History', webRoute: '/admin/trips', feature: 'route_enabled', status: 'planned'},
      {key: 'leave', label: 'Leave', webRoute: '/admin/leave', status: 'implemented', screen: 'AdminLeave'},
      {key: 'build-your-site', label: 'Website Builder', webRoute: '/admin/build-your-site', feature: 'website_enabled', status: 'planned'},
      {key: 'notifications', label: 'Notifications', webRoute: '/admin/notifications', status: 'implemented', screen: 'AdminNotifications'},
      {key: 'accounts', label: 'Accounts', webRoute: '/admin/accounts', feature: ['fees_enabled', 'salary_enabled'], status: 'planned'},
      {key: 'reports', label: 'Reports', webRoute: '/admin/reports', status: 'planned'},
      {key: 'support', label: 'Support', webRoute: '/admin/support', status: 'planned'},
      {key: 'academic-calendar', label: 'Academic Calendar', webRoute: '/admin/academic-calendar', feature: 'examinations_enabled', status: 'planned'},
      {key: 'exam-settings', label: 'Exam Settings', webRoute: '/admin/exam-settings', feature: 'examinations_enabled', status: 'planned'},
      {key: 'examinations', label: 'Examinations', webRoute: '/admin/examinations', feature: 'examinations_enabled', status: 'planned'},
      {key: 'marks-entry', label: 'Marks Entry', webRoute: '/admin/marks-entry', feature: 'examinations_enabled', status: 'planned'},
      {key: 'promotion', label: 'Promotion', webRoute: '/admin/promotion', feature: 'examinations_enabled', status: 'planned'},
      {key: 'exam-results', label: 'Exam Results', webRoute: '/admin/exam-results', feature: 'examinations_enabled', status: 'planned'},
      {key: 'profile', label: 'My Profile', webRoute: '/admin/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
  pilot: {
    key: 'pilot',
    homeTitle: 'Vehicle Status',
    modules: [
      {key: 'broadcast', label: 'Broadcast', webRoute: '/pilot/broadcast', status: 'planned'},
      {key: 'leave', label: 'Leave', webRoute: '/pilot/leave', status: 'planned'},
      {key: 'trips', label: 'Trips', webRoute: '/pilot/trips', status: 'planned'},
      {key: 'report', label: 'Report', webRoute: '/pilot/report', status: 'planned'},
      {key: 'profile', label: 'My Profile', webRoute: '/pilot/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
  master: {
    key: 'master',
    homeTitle: 'Schools',
    modules: [
      {key: 'billing', label: 'Billing', webRoute: '/master/billing', status: 'planned'},
      {key: 'system-health', label: 'System Health', webRoute: '/master/system-health', status: 'planned'},
      {key: 'support', label: 'Support', webRoute: '/master/support', status: 'planned'},
      {key: 'accounts', label: 'Accounts', webRoute: '/master/accounts', excludedRoles: ['submaster'], status: 'planned'},
      {key: 'profile', label: 'My Profile', webRoute: '/master/profile', status: 'implemented', screen: 'Profile'},
    ],
  },
};

export const ROLE_PORTALS: Record<UserRole, PortalKey> = {
  parent: 'parent',
  teacher: 'teacher',
  staff: 'staff',
  admin: 'admin',
  subadmin: 'admin',
  pilot: 'pilot',
  master: 'master',
  submaster: 'master',
};

export function getPortalForRole(role: UserRole): PortalDefinition {
  return PORTALS[ROLE_PORTALS[role]];
}

function isFeatureGateSatisfied(
  feature: PortalModuleDefinition['feature'],
  features: FeatureFlags | null | undefined,
): boolean {
  if (!feature) {
    return true;
  }
  const keys = Array.isArray(feature) ? feature : [feature];
  return keys.some(key => isFeatureEnabled(features, key));
}

/**
 * A module is available when its native screen is implemented, the role is
 * allowed to see it, and every feature requirement (any-of) is enabled.
 * Missing feature data fails closed, mirroring the web FeatureRoute.
 */
export function isModuleAvailable(
  module: PortalModuleDefinition,
  role: UserRole,
  features: FeatureFlags | null | undefined,
): boolean {
  if (module.status !== 'implemented') {
    return false;
  }
  if (module.excludedRoles?.includes(role)) {
    return false;
  }
  return isFeatureGateSatisfied(module.feature, features);
}

export function getAvailableModules(
  portal: PortalDefinition,
  role: UserRole,
  features: FeatureFlags | null | undefined,
): PortalModuleDefinition[] {
  return portal.modules.filter(module =>
    isModuleAvailable(module, role, features),
  );
}
