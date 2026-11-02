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
  isActive?: boolean;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  username?: string;
  password?: string;
  roleId?: number;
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
}

export const CLIENT_MENUS: ClientMenuDefinition[] = [
  {
    id: 'dashboard',
    name: 'Dashboard Utama',
    permissionCode: 'menu:dashboard',
    path: '/dashboard',
    description: 'Akses statistik agregat, ringkasan realisasi APBDes, dan ringkasan status sistem',
    category: 'Ringkasan Utama',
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
    description: 'Akses eksplorasi data APBDes 2025, pagu anggaran, dan realisasi belanja desa',
    category: 'Siskeudes & Operasional',
  },
  {
    id: 'monitoring',
    name: 'Monitoring API',
    permissionCode: 'menu:monitoring',
    path: '/monitoring',
    description: 'Akses grafik latensi, kuota rate limit, dan log kesehatan database',
    category: 'Siskeudes & Operasional',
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
    description: 'Akses konfigurasi peran dan pembagian hak akses menu aplikasi client',
    category: 'Tata Kelola Sistem',
  },
  {
    id: 'audit',
    name: 'Audit Aktivitas',
    permissionCode: 'menu:audit',
    path: '/audit',
    description: 'Akses catatan audit trail aktivitas perubahan data dan log keamanan',
    category: 'Tata Kelola Sistem',
  },
  {
    id: 'settings',
    name: 'Pengaturan Sistem',
    permissionCode: 'menu:settings',
    path: '/settings',
    description: 'Akses informasi parameter sistem, koneksi gateway, dan konfigurasi portal',
    category: 'Tata Kelola Sistem',
  },
];

