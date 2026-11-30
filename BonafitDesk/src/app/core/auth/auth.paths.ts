import { USER_ROLES, UserRole } from '../../models/auth-session.dto';

export const AUTH_PATHS = {
  login: '/login',
  changePassword: '/cambiar-clave',
  admin: '/admin',
  adminHome: '/admin/calendar',
  adminSchedules: '/admin/horarios',
  adminStats: '/admin/stats',
  adminTasks: '/admin/tareas',
  adminAccounting: '/admin/contabilidad',
  adminClients: '/admin/clients',
  adminCoupons: '/admin/cupones',
  adminSettings: '/admin/settings',
  client: '/app',
  clientHome: '/app/agenda',
  clientProfile: '/app/profile',
  clientSettings: '/app/ajustes',
} as const;

export function homeForRole(role: UserRole): string {
  return role === USER_ROLES.admin ? AUTH_PATHS.adminHome : AUTH_PATHS.clientHome;
}
