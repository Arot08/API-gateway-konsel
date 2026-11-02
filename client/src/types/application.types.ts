export interface ClientAppIp {
  id: number;
  clientAppId: string;
  ipAddress: string;
  description: string | null;
  createdAt: string;
}

export interface ClientAppVillageAccess {
  id: number;
  clientAppId: string;
  kdDesa: string;
  createdAt: string;
}

export interface ClientAppScope {
  id: number;
  clientAppId: string;
  permissionId: number;
  permission?: {
    id: number;
    code: string;
    groupName: string;
    description: string | null;
  };
}

export interface ClientApplication {
  id: string;
  appName: string;
  organization: string | null;
  clientId: string;
  secretPrefix: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  rateLimitPerMinute: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  ipWhitelists?: ClientAppIp[];
  villageAccess?: ClientAppVillageAccess[];
  scopes?: ClientAppScope[];
}

export interface CreateApplicationPayload {
  appName: string;
  organization?: string;
  rateLimitPerMinute?: number;
  whitelistedIps?: string[];
  villageCodes?: string[];
  scopes?: string[];
}

export interface RegisterAppResponseData {
  id: string;
  appName: string;
  organization: string | null;
  status: string;
  clientId: string;
  clientSecret: string;
  secretNotice: string;
}

