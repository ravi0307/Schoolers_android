import {
  ROLE_PORTALS,
  getAvailableModules,
  getPortalForRole,
  isModuleAvailable,
  type PortalModuleDefinition,
} from '@/app/navigation/portalRegistry';
import {
  FEATURE_KEYS,
  isFeatureEnabled,
  sanitizeFeatureFlags,
  type FeatureKey,
} from '@/core/auth/features';
import {
  ROLE_LABELS,
  USER_ROLES,
  getRoleLabel,
  isUserRole,
} from '@/core/auth/roles';

describe('roles and feature flags', () => {
  it('recognises exactly the eight backend/web roles', () => {
    expect([...USER_ROLES]).toEqual([
      'parent',
      'teacher',
      'staff',
      'admin',
      'subadmin',
      'pilot',
      'master',
      'submaster',
    ]);
    expect(isUserRole('student')).toBe(false);
    expect(isUserRole('admin')).toBe(true);
    expect(isUserRole(undefined)).toBe(false);
    USER_ROLES.forEach(role => {
      expect(ROLE_LABELS[role]).toBeTruthy();
    });
    expect(getRoleLabel('submaster')).toBe('Sub-Master');
    expect(getRoleLabel('unknown')).toBe('unknown');
  });

  it('keeps only known boolean feature flags', () => {
    expect(
      sanitizeFeatureFlags({
        examinations_enabled: true,
        bogus_flag: true,
        library_enabled: 'yes',
      }),
    ).toEqual({examinations_enabled: true});
    expect(sanitizeFeatureFlags(null)).toBeNull();
    expect(sanitizeFeatureFlags([])).toBeNull();
    expect(sanitizeFeatureFlags({bogus_flag: true})).toBeNull();
    expect(sanitizeFeatureFlags({route_enabled: false})).toEqual({
      route_enabled: false,
    });
  });

  it('fails closed when a feature flag is absent or false', () => {
    expect(isFeatureEnabled(null, 'route_enabled')).toBe(false);
    expect(isFeatureEnabled({}, 'route_enabled')).toBe(false);
    expect(isFeatureEnabled({route_enabled: false}, 'route_enabled')).toBe(false);
    expect(isFeatureEnabled({route_enabled: true}, 'route_enabled')).toBe(true);
    expect(FEATURE_KEYS).toContain('examinations_enabled');
    expect(FEATURE_KEYS).toHaveLength(6);
  });
});

describe('role-based portal registry', () => {
  it.each([
    ['parent', 'Home'],
    ['teacher', 'Dashboard'],
    ['staff', 'Broadcast'],
    ['admin', 'Dashboard'],
    ['subadmin', 'Dashboard'],
    ['pilot', 'Vehicle Status'],
    ['master', 'Schools'],
    ['submaster', 'Schools'],
  ] as const)('maps %s to the %s home title', (role, homeTitle) => {
    expect(ROLE_PORTALS[role]).toBeDefined();
    expect(getPortalForRole(role).homeTitle).toBe(homeTitle);
  });

  it('has no duplicate module keys inside a portal', () => {
    USER_ROLES.forEach(role => {
      const keys = getPortalForRole(role).modules.map(module => module.key);
      expect(new Set(keys).size).toBe(keys.length);
    });
  });

  it('exposes only implemented modules and gives each one a native screen', () => {
    const allFeatures = {
      route_enabled: true,
      website_enabled: true,
      library_enabled: true,
      fees_enabled: true,
      salary_enabled: true,
      examinations_enabled: true,
    };
    const expectedModules: Record<(typeof USER_ROLES)[number], string[]> = {
      parent: ['attendance', 'timetable', 'marks', 'leave', 'communication', 'announcements', 'notifications', 'notification-preferences', 'profile'],
      teacher: ['attendance', 'marks', 'timetable', 'broadcasts', 'communication', 'notifications', 'profile'],
      staff: ['profile'],
      admin: ['classes', 'attendance', 'timetable', 'holidays', 'subjects', 'broadcast', 'students', 'staff', 'leave', 'notifications', 'profile'],
      subadmin: ['classes', 'attendance', 'timetable', 'holidays', 'subjects', 'broadcast', 'students', 'staff', 'leave', 'notifications', 'profile'],
      pilot: ['profile'],
      master: ['profile'],
      submaster: ['profile'],
    };

    USER_ROLES.forEach(role => {
      const portal = getPortalForRole(role);
      const available = getAvailableModules(portal, role, allFeatures);
      expect(available.map(module => module.key)).toEqual(
        expectedModules[role],
      );
      available.forEach(module => {
        expect(module.status).toBe('implemented');
        expect(module.screen).toBeDefined();
      });
    });

    USER_ROLES.forEach(role => {
      getPortalForRole(role).modules.forEach(module => {
        if (module.status === 'planned') {
          expect(module.screen).toBeUndefined();
        } else {
          expect(module.screen).toBeDefined();
        }
      });
    });
  });

  it('maps implemented modules to their native stack screens', () => {
    const moduleFor = (role: (typeof USER_ROLES)[number], key: string) =>
      getPortalForRole(role).modules.find(module => module.key === key);

    expect(moduleFor('parent', 'announcements')?.screen).toBe('Announcements');
    expect(moduleFor('parent', 'notifications')?.screen).toBe('Notifications');
    expect(moduleFor('parent', 'notification-preferences')?.screen).toBe(
      'ParentNotificationPreferences',
    );
    expect(moduleFor('parent', 'communication')?.screen).toBe(
      'ParentCommunication',
    );
    expect(moduleFor('parent', 'profile')?.screen).toBe('Profile');
    expect(moduleFor('parent', 'attendance')?.screen).toBe('ParentAttendance');
    expect(moduleFor('parent', 'timetable')?.screen).toBe('ParentTimetable');
    expect(moduleFor('parent', 'marks')?.screen).toBe('ParentMarks');
    expect(moduleFor('parent', 'leave')?.screen).toBe('ParentLeave');
    expect(moduleFor('teacher', 'broadcasts')?.screen).toBe(
      'TeacherBroadcasts',
    );
    expect(moduleFor('teacher', 'communication')?.screen).toBe(
      'TeacherCommunication',
    );
    expect(moduleFor('teacher', 'notifications')?.screen).toBe('Notifications');
    expect(moduleFor('teacher', 'profile')?.screen).toBe('Profile');
    expect(moduleFor('teacher', 'attendance')?.screen).toBe('TeacherAttendance');
    expect(moduleFor('teacher', 'marks')?.screen).toBe('TeacherMarks');
    expect(moduleFor('teacher', 'timetable')?.screen).toBe('TeacherTimetable');
    expect(moduleFor('admin', 'attendance')?.screen).toBe('AdminAttendance');
    expect(moduleFor('admin', 'timetable')?.screen).toBe('AdminTimetable');
    expect(moduleFor('admin', 'classes')?.screen).toBe('AdminClasses');
    expect(moduleFor('admin', 'holidays')?.screen).toBe('AdminHolidays');
    expect(moduleFor('admin', 'subjects')?.screen).toBe('AdminSubjects');
    expect(moduleFor('admin', 'students')?.screen).toBe('AdminStudents');
    expect(moduleFor('admin', 'staff')?.screen).toBe('AdminStaff');
    expect(moduleFor('admin', 'broadcast')?.screen).toBe('AdminBroadcast');
    expect(moduleFor('admin', 'notifications')?.screen).toBe(
      'AdminNotifications',
    );
    expect(moduleFor('subadmin', 'staff')?.screen).toBe('AdminStaff');
    expect(moduleFor('subadmin', 'broadcast')?.screen).toBe('AdminBroadcast');
    expect(moduleFor('subadmin', 'notifications')?.screen).toBe(
      'AdminNotifications',
    );
    expect(moduleFor('admin', 'leave')?.screen).toBe('AdminLeave');
    expect(moduleFor('teacher', 'students')?.status).toBe('planned');
    expect(moduleFor('parent', 'notification-preferences')?.status).toBe(
      'implemented',
    );
    expect(moduleFor('master', 'accounts')?.status).toBe('planned');
    USER_ROLES.filter(role => role !== 'parent' && role !== 'teacher').forEach(
      role => {
        expect(moduleFor(role, 'profile')?.screen).toBe('Profile');
      },
    );
  });

  it('gates modules by status, role exclusion and any-of feature flags', () => {
    const base: Omit<PortalModuleDefinition, 'status'> = {
      key: 'feature-module',
      label: 'Feature Module',
      webRoute: '/x',
    };
    expect(isModuleAvailable({...base, status: 'planned'}, 'admin', {})).toBe(false);
    expect(isModuleAvailable({...base, status: 'implemented'}, 'admin', null)).toBe(true);

    const routeGated: PortalModuleDefinition = {
      ...base,
      status: 'implemented',
      feature: 'route_enabled',
    };
    expect(isModuleAvailable(routeGated, 'admin', null)).toBe(false);
    expect(isModuleAvailable(routeGated, 'admin', {route_enabled: false})).toBe(false);
    expect(isModuleAvailable(routeGated, 'admin', {route_enabled: true})).toBe(true);

    const anyOfFeatures: FeatureKey[] = ['fees_enabled', 'salary_enabled'];
    const accountsGated: PortalModuleDefinition = {
      ...base,
      status: 'implemented',
      feature: anyOfFeatures,
    };
    expect(isModuleAvailable(accountsGated, 'admin', {fees_enabled: true})).toBe(true);
    expect(isModuleAvailable(accountsGated, 'admin', {salary_enabled: true})).toBe(true);
    expect(
      isModuleAvailable(accountsGated, 'admin', {
        fees_enabled: false,
        salary_enabled: false,
      }),
    ).toBe(false);

    const masterOnly: PortalModuleDefinition = {
      ...base,
      status: 'implemented',
      excludedRoles: ['submaster'],
    };
    expect(isModuleAvailable(masterOnly, 'submaster', null)).toBe(false);
    expect(isModuleAvailable(masterOnly, 'master', null)).toBe(true);
  });

  it('lists implemented, enabled modules for a role', () => {
    const portal = {
      key: 'admin' as const,
      homeTitle: 'Dashboard',
      modules: [
        {
          key: 'classes',
          label: 'Classes',
          webRoute: '/admin/classes',
          status: 'implemented' as const,
        },
        {
          key: 'routes',
          label: 'Routes',
          webRoute: '/admin/routes',
          feature: 'route_enabled' as const,
          status: 'implemented' as const,
        },
        {
          key: 'exams',
          label: 'Examinations',
          webRoute: '/admin/examinations',
          feature: 'examinations_enabled' as const,
          status: 'planned' as const,
        },
      ],
    };
    expect(
      getAvailableModules(portal, 'admin', {route_enabled: true}).map(m => m.key),
    ).toEqual(['classes', 'routes']);
    expect(
      getAvailableModules(portal, 'admin', {route_enabled: false}).map(m => m.key),
    ).toEqual(['classes']);
  });

  it('mirrors the web admin feature-gated routes', () => {
    const adminModules = getPortalForRole('admin').modules;
    const byKey = new Map(adminModules.map(module => [module.key, module]));
    expect(byKey.get('routes')?.feature).toBe('route_enabled');
    expect(byKey.get('vehicle-monitoring')?.feature).toBe('route_enabled');
    expect(byKey.get('trips')?.feature).toBe('route_enabled');
    expect(byKey.get('build-your-site')?.feature).toBe('website_enabled');
    expect(byKey.get('accounts')?.feature).toEqual([
      'fees_enabled',
      'salary_enabled',
    ]);
    [
      'academic-calendar',
      'exam-settings',
      'examinations',
      'marks-entry',
      'promotion',
      'exam-results',
    ].forEach(key => {
      expect(byKey.get(key)?.feature).toBe('examinations_enabled');
    });
  });
});
