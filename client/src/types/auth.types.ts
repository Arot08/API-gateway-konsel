export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  fullName: string;
  organizationId?: string | null;
  organizationName?: string | null;
  organizationCode?: string | null;
  roles: string[];
  permissions: string[];
}

export interface AuthLoginResponse {
  statusCode: number;
  message: string;
  data: {
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
    user: AuthUser;
  };
}

