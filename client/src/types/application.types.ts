import type { OrganizationOption } from './organization.types';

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
  organizationId?: string | null;
  org?: OrganizationOption | null;
  createdByUserId?: string | null;
  createdBy?: {
    id: string;
    fullName: string;
    username: string | null;
  } | null;
  clientId: string;
  secretPrefix: string;
  maskedSecret?: string;
  canRevealSecret?: boolean;
  clientSecret?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  rateLimitPerMinute: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  ipWhitelists?: ClientAppIp[];
  villageAccess?: ClientAppVillageAccess[];
  allowedVillages?: string[];
  scopes?: (ClientAppScope | string)[];
}

export interface CreateApplicationPayload {
  appName: string;
  organization?: string;
  organizationId?: string;
  rateLimitPerMinute?: number;
  whitelistedIps?: string[];
  villageCodes?: string[];
  scopes?: string[];
}

export interface UpdateApplicationPayload {
  appName?: string;
  organization?: string;
  organizationId?: string | null;
  rateLimitPerMinute?: number;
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

export interface GatewayApiDefinition {
  id: string;
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  scope: string;
  category: string;
  description: string;
}

export const GATEWAY_API_CATALOG: GatewayApiDefinition[] = [
  {
    id: 'api-kecamatan-list',
    name: 'Daftar Seluruh Kecamatan',
    method: 'GET',
    path: '/siskeudes/api/v1/kecamatan',
    scope: 'siskeudes:kecamatan:read',
    category: 'Master Wilayah',
    description: 'Mengambil daftar 25 kecamatan di Kab. Konawe Selatan beserta kalkulasi jumlah desa.',
  },
  {
    id: 'api-kecamatan-detail',
    name: 'Detail Kecamatan & Daftar Desa',
    method: 'GET',
    path: '/siskeudes/api/v1/kecamatan/{kdKec}',
    scope: 'siskeudes:kecamatan-detail:read',
    category: 'Master Wilayah',
    description: 'Mengambil data satu kecamatan beserta daftar seluruh desa di dalamnya.',
  },
  {
    id: 'api-desa-list',
    name: 'Daftar Desa & Filter Pencarian',
    method: 'GET',
    path: '/siskeudes/api/v1/desa',
    scope: 'siskeudes:desa:read',
    category: 'Master Wilayah',
    description: 'Mengambil daftar desa dari tabel Ref_Desa dengan pembatasan wewenang desa.',
  },
  {
    id: 'api-desa-detail',
    name: 'Detail Desa & Profil Aparatur',
    method: 'GET',
    path: '/siskeudes/api/v1/desa/{kdDesa}',
    scope: 'siskeudes:desa-detail:read',
    category: 'Master Wilayah',
    description: 'Mengambil detail desa beserta profil pemerintahan (terikat otorisasi desa).',
  },
  {
    id: 'api-referensi-kabkota',
    name: 'Referensi Master Kab/Kota',
    method: 'GET',
    path: '/siskeudes/api/v1/ref-kab-kota',
    scope: 'siskeudes:referensi:read',
    category: 'Referensi Sistem',
    description: 'Mengambil referensi master kabupaten dan kota dari database SISKEUDES SQL Server.',
  },
  {
    id: 'api-pagu-apbdes-agregasi',
    name: 'Pagu Agregasi APBDes SISKEUDES',
    method: 'GET',
    path: '/siskeudes/api/v1/anggaran/pagu',
    scope: 'siskeudes:anggaran:read',
    category: 'Anggaran & Pagu APBDes',
    description:
      'Menarik data pagu APBDes agregat level Kabupaten, Kecamatan, atau Desa, dengan filter Akun 4 (Pendapatan), Akun 5 (Belanja Bidang 1-5), dan Sumber Dana (DD/DDS, ADD, PAD, dll).',
  },
];

