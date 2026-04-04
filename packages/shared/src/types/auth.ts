export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
}

export type AuthStatus = 'booting' | 'anonymous' | 'authenticated';

export interface AuthSessionStatus {
  status: 'authenticated' | 'anonymous';
  user?: AuthUser;
}

export interface AuthConfig {
  enabled: boolean;
  googleClientId?: string;
}
