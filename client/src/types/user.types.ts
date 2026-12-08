import type { OrganizationOption } from './organization.types';

export type DataScope = 'none' | 'own' | 'org' | 'all';

export const DATA_SCOPE_OPTIONS: Array<{ value: DataScope; label: string; shortLabel: string }> = [
  { value: 'none', label: 'Tidak Ada Akses', shortLabel: 'Tidak' },
  { value: 'own', label: 'Milik Sendiri (User)', shortLabel: 'Sendiri' },
  { value: 'org', label: 'Satu Organisasi (OPD)', shortLabel: 'Organisasi' },
  { value: 'all', label: 'Semua Data', shortLabel: 'Semua' },
];

export const BINARY_SCOPE_OPTIONS: Array<{ value: DataScope; label: string; shortLabel: string }> = [
  { value: 'none', label: 'Tidak', shortLabel: 'Tidak' },
  { value: 'all', label: 'Semua Data', shortLabel: 'Semua' },
];

export interface PermissionMatrixActionDef {
  action: string;
  label: string;
  kind: 'scoped4' | 'scopedAllOnly' | 'boolean';
}

export interface PermissionMatrixModuleDef {
  module: string;
  label: string;
  description: string;
  menuPermission: string;
  readKind: 'scoped4' | 'scopedAllOnly';
  hasCreate: boolean;
  createKind?: 'boolean' | 'scoped4';
  updateKind: 'scoped4' | 'scopedAllOnly' | 'none';
  deleteKind: 'scoped4' | 'scopedAllOnly' | 'none';
  extraActions?: PermissionMatrixActionDef[];
}

export const PERMISSION_MATRIX_MODULES: PermissionMatrixModuleDef[] = [
  {
    module: 'applications',
    label: 'Aplikasi Terdaftar',
    description: 'Registrasi, edit metadata, hapus, approval, dan scope API aplikasi',
    menuPermission: 'menu:applications',
    readKind: 'scoped4',
    hasCreate: true,
    createKind: 'boolean',
    updateKind: 'scoped4',
    deleteKind: 'scoped4',
    extraActions: [
      { action: 'approve', label: 'Approve / Suspend', kind: 'boolean' },
      { action: 'scopes', label: 'Edit Scope API', kind: 'scoped4' },
    ],
  },
  {
    module: 'whitelist',
    label: 'Whitelist IP & Desa',
    description: 'Pengaturan alamat IP dan pembatasan desa pada aplikasi',
    menuPermission: 'menu:whitelist',
    readKind: 'scoped4',
    hasCreate: true,
    createKind: 'scoped4',
    updateKind: 'scoped4',
    deleteKind: 'scoped4',
  },
  {
    module: 'credentials',
    label: 'Kredensial & OAuth',
    description: 'Daftar kredensial, dekripsi/lihat secret, dan rotasi secret',
    menuPermission: 'menu:credentials',
    readKind: 'scoped4',
    hasCreate: false,
    updateKind: 'none',
    deleteKind: 'none',
    extraActions: [
      { action: 'reveal', label: 'Lihat Secret', kind: 'scoped4' },
      { action: 'rotate', label: 'Rotasi Secret', kind: 'scoped4' },
    ],
  },
  {
    module: 'users',
    label: 'Manajemen Pengguna',
    description: 'Akun dashboard, status aktif, dan penetapan organisasi/peran',
    menuPermission: 'menu:users',
    readKind: 'scoped4',
    hasCreate: true,
    createKind: 'boolean',
    updateKind: 'scoped4',
    deleteKind: 'scoped4',
  },
  {
    module: 'organizations',
    label: 'Master Organisasi / OPD',
    description: 'Data master OPD, Kecamatan, Desa, dan instansi eksternal',
    menuPermission: 'menu:organizations',
    readKind: 'scoped4',
    hasCreate: true,
    createKind: 'boolean',
    updateKind: 'scoped4',
    deleteKind: 'scoped4',
  },
  {
    module: 'roles',
    label: 'Peran & Hak Akses',
    description: 'Konfigurasi peran sistem dan matriks hak akses',
    menuPermission: 'menu:roles',
    readKind: 'scopedAllOnly',
    hasCreate: true,
    createKind: 'boolean',
    updateKind: 'scopedAllOnly',
    deleteKind: 'scopedAllOnly',
  },
];

export interface UserRoleInfo {
  id: number;
  name: string;
  description?: string;
}

export interface UserItem {
  id: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  organizationId?: string | null;
  organization?: OrganizationOption | null;
  createdByUserId?: string | null;
  createdBy?: {
    id: string;
    fullName: string;
    username: string | null;
  } | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  roles: UserRoleInfo[];
  permissions: string[];
}

export interface PermissionItem {
  id: number;
  code: string;
  groupName: string;
  description: string | null;
}

export interface RoleItem {
  id: number;
  name: string;
  description: string | null;
  userCount: number;
  permissions: PermissionItem[];
  createdAt: string;
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  username: string;
  password: string;
  roleId: number;
  organizationId?: string | null;
  isActive?: boolean;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  username?: string;
  password?: string;
  roleId?: number;
  organizationId?: string | null;
  isActive?: boolean;
}

export interface CreateRolePayload {
  name: string;
  description?: string;
  permissionCodes?: string[];
}

export interface UpdateRolePayload {
  name?: string;
  description?: string;
  permissionCodes?: string[];
}

export interface ClientMenuDefinition {
  id: string;
  name: string;
  permissionCode: string;
  path: string;
  description: string;
  category: string;
  isNonCrud?: boolean;
}

export const CLIENT_MENUS: ClientMenuDefinition[] = [
  {
    id: 'dashboard',
    name: 'Dashboard Utama',
    permissionCode: 'menu:dashboard',
    path: '/dashboard',
    description: 'Akses statistik agregat, ringkasan realisasi APBDes, dan status sistem',
    category: 'Ringkasan Utama',
    isNonCrud: true,
  },
  {
    id: 'organizations',
    name: 'Master Organisasi',
    permissionCode: 'menu:organizations',
    path: '/organizations',
    description: 'Data master OPD, Kecamatan, Desa, dan instansi pengguna API',
    category: 'Tata Kelola Sistem',
  },
  {
    id: 'applications',
    name: 'Aplikasi Terdaftar',
    permissionCode: 'menu:applications',
    path: '/applications',
    description: 'Akses melihat dan memverifikasi aplikasi pihak ketiga yang terintegrasi',
    category: 'Manajemen Integrasi',
  },
  {
    id: 'whitelist',
    name: 'Whitelist Akses',
    permissionCode: 'menu:whitelist',
    path: '/whitelist',
    description: 'Akses pengaturan IP whitelist dan pembatasan wilayah kode desa',
    category: 'Manajemen Integrasi',
  },
  {
    id: 'credentials',
    name: 'Kredensial & OAuth',
    permissionCode: 'menu:credentials',
    path: '/credentials',
    description: 'Akses manajemen Client ID, Client Secret, dan token otorisasi RFC 6749',
    category: 'Manajemen Integrasi',
  },
  {
    id: 'siskeudes',
    name: 'Data SISKEUDES',
    permissionCode: 'menu:siskeudes',
    path: '/siskeudes',
    description: 'Akses eksplorasi data APBDes, pagu anggaran, dan realisasi belanja desa',
    category: 'Siskeudes & Operasional',
    isNonCrud: true,
  },
  {
    id: 'monitoring',
    name: 'Monitoring API',
    permissionCode: 'menu:monitoring',
    path: '/monitoring',
    description: 'Akses grafik latensi, kuota rate limit, dan log kesehatan database',
    category: 'Siskeudes & Operasional',
    isNonCrud: true,
  },
  {
    id: 'users',
    name: 'Manajemen Pengguna',
    permissionCode: 'menu:users',
    path: '/users',
    description: 'Akses manajemen akun pengguna portal dan penetapan peran akun',
    category: 'Tata Kelola Sistem',
  },
  {
    id: 'roles',
    name: 'Peran & Hak Akses',
    permissionCode: 'menu:roles',
    path: '/roles',
    description: 'Akses konfigurasi peran dan matriks hak akses CRUD',
    category: 'Tata Kelola Sistem',
  },
  {
    id: 'audit',
    name: 'Audit Aktivitas',
    permissionCode: 'menu:audit',
    path: '/audit',
    description: 'Akses catatan audit trail aktivitas perubahan data dan log keamanan',
    category: 'Tata Kelola Sistem',
    isNonCrud: true,
  },
  {
    id: 'settings',
    name: 'Pengaturan Sistem',
    permissionCode: 'menu:settings',
    path: '/settings',
    description: 'Akses informasi parameter sistem, koneksi gateway, dan konfigurasi portal',
    category: 'Tata Kelola Sistem',
    isNonCrud: true,
  },
];

export const NON_CRUD_MENUS = CLIENT_MENUS.filter((m) => m.isNonCrud);
