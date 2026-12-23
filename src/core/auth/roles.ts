/**
 * Roles issued by the Schoolers backend `User.role` column and the JWT `role`
 * claim. `staff` exists in the web role matrix; the backend authorises it
 * through role checks where applicable. There is no `student` role.
 */
export const USER_ROLES = [
  'parent',
  'teacher',
  'staff',
  'admin',
  'subadmin',
  'pilot',
  'master',
  'submaster',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  parent: 'Parent',
  teacher: 'Teacher',
  staff: 'Staff',
  admin: 'School Admin',
  subadmin: 'Sub Admin',
  pilot: 'Pilot',
  master: 'Master Admin',
  submaster: 'Sub-Master',
};

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value)
  );
}

export function getRoleLabel(role: string): string {
  return isUserRole(role) ? ROLE_LABELS[role] : role;
}
