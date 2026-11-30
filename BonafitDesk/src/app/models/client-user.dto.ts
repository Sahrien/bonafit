import { UserRole } from './auth-session.dto';

export interface ClientUserDto {
  id: string;
  clientId: string;
  email: string;
  displayName: string;
  role: UserRole;
  mustChangePassword: boolean;
  temporaryPassword: string;
}
