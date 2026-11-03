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
  clientSecret?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  rateLimitPerMinute: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  ipWhitelists?: ClientAppIp[];
  villageAccess?: ClientAppVillageAccess[];
  allowedVillages?: string[];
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
    id: 'api-kecamatan',
    name: 'Master Kecamatan',
    method: 'GET',
    path: '/siskeudes/api/v1/kecamatan',
    scope: 'siskeudes:wilayah:read',
    category: 'Master Wilayah',
    description: 'Mengambil daftar 25 kecamatan di Kab. Konawe Selatan beserta kalkulasi jumlah desa.',
  },
  {
    id: 'api-desa',
    name: 'Master Desa & Profil Aparatur',
    method: 'GET',
    path: '/siskeudes/api/v1/desa',
    scope: 'siskeudes:wilayah:read',
    category: 'Master Wilayah',
    description: 'Mengambil daftar desa, kontak kepala desa, dan profil aparatur (terikat otorisasi desa).',
  },
  {
    id: 'api-apbdes',
    name: 'Pagu Anggaran APBDes 2025',
    method: 'GET',
    path: '/siskeudes/api/v1/apbdes',
    scope: 'siskeudes:apbdes:read',
    category: 'Keuangan Desa',
    description: 'Mengambil data pagu APBDes Akun 4 (Pendapatan) & Akun 5 (Belanja) dengan filter Dana Desa.',
  },
  {
    id: 'api-spp',
    name: 'Penatausahaan & Realisasi SPP',
    method: 'GET',
    path: '/siskeudes/api/v1/spp',
    scope: 'siskeudes:spp:read',
    category: 'Keuangan Desa',
    description: 'Mengambil data Surat Permintaan Pembayaran (SPP) dan realisasi pencairan dana desa.',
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
];

