import { ForbiddenException } from '@nestjs/common';

export type DataScope = 'none' | 'own' | 'org' | 'all';

const SCOPE_RANK: Record<DataScope, number> = {
  none: 0,
  own: 1,
  org: 2,
  all: 3,
};

export interface AuthenticatedDashboardUser {
  id: string;
  email?: string;
  username?: string;
  fullName?: string;
  type: 'DASHBOARD_USER' | 'EXTERNAL_APP';
  roles?: string[];
  permissions?: string[];
  organizationId?: string | null;
  organizationName?: string | null;
  organizationCode?: string | null;
}

export interface MasterPermissionDefinition {
  code: string;
  groupName: string;
  description: string;
}

/**
 * Katalog terpusat seluruh master permission sistem (Menu + Granular CRUD 4-Scope).
 */
export const GRANULAR_PERMISSION_CATALOG: MasterPermissionDefinition[] = [
  // Menu Access
  { code: 'menu:dashboard', groupName: 'MENU_ACCESS', description: 'Akses Menu Dashboard Utama' },
  { code: 'menu:organizations', groupName: 'MENU_ACCESS', description: 'Akses Menu Master Organisasi / OPD' },
  { code: 'menu:applications', groupName: 'MENU_ACCESS', description: 'Akses Menu Manajemen Aplikasi Terdaftar' },
  { code: 'menu:whitelist', groupName: 'MENU_ACCESS', description: 'Akses Menu Whitelist IP & Batasan Akses Desa' },
  { code: 'menu:credentials', groupName: 'MENU_ACCESS', description: 'Akses Menu Kredensial & Manajemen OAuth 2.0' },
  { code: 'menu:siskeudes', groupName: 'MENU_ACCESS', description: 'Akses Menu Eksplorasi Data SISKEUDES' },
  { code: 'menu:monitoring', groupName: 'MENU_ACCESS', description: 'Akses Menu Monitoring API & Performa Sistem' },
  { code: 'menu:users', groupName: 'MENU_ACCESS', description: 'Akses Menu Manajemen Pengguna' },
  { code: 'menu:roles', groupName: 'MENU_ACCESS', description: 'Akses Menu Peran & Hak Akses Menu' },
  { code: 'menu:audit', groupName: 'MENU_ACCESS', description: 'Akses Menu Audit Trail Aktivitas' },
  { code: 'menu:settings', groupName: 'MENU_ACCESS', description: 'Akses Menu Pengaturan & Informasi Gateway' },

  // Modul: Aplikasi Terdaftar (applications)
  { code: 'applications:read:own', groupName: 'APPLICATIONS', description: 'Lihat data aplikasi milik sendiri' },
  { code: 'applications:read:org', groupName: 'APPLICATIONS', description: 'Lihat data aplikasi satu organisasi (OPD)' },
  { code: 'applications:read:all', groupName: 'APPLICATIONS', description: 'Lihat seluruh data aplikasi' },
  { code: 'applications:create', groupName: 'APPLICATIONS', description: 'Input / daftar aplikasi baru' },
  { code: 'applications:update:own', groupName: 'APPLICATIONS', description: 'Edit aplikasi milik sendiri' },
  { code: 'applications:update:org', groupName: 'APPLICATIONS', description: 'Edit aplikasi satu organisasi (OPD)' },
  { code: 'applications:update:all', groupName: 'APPLICATIONS', description: 'Edit seluruh aplikasi' },
  { code: 'applications:delete:own', groupName: 'APPLICATIONS', description: 'Hapus aplikasi milik sendiri' },
  { code: 'applications:delete:org', groupName: 'APPLICATIONS', description: 'Hapus aplikasi satu organisasi (OPD)' },
  { code: 'applications:delete:all', groupName: 'APPLICATIONS', description: 'Hapus seluruh aplikasi' },
  { code: 'applications:approve', groupName: 'APPLICATIONS', description: 'Setujui / Tolak / Suspend status aplikasi' },
  { code: 'applications:scopes:own', groupName: 'APPLICATIONS', description: 'Edit scope API aplikasi milik sendiri' },
  { code: 'applications:scopes:org', groupName: 'APPLICATIONS', description: 'Edit scope API aplikasi satu organisasi (OPD)' },
  { code: 'applications:scopes:all', groupName: 'APPLICATIONS', description: 'Edit scope API seluruh aplikasi' },

  // Modul: Whitelist IP & Otorisasi Desa (whitelist)
  { code: 'whitelist:read:own', groupName: 'WHITELIST', description: 'Lihat whitelist IP & desa aplikasi milik sendiri' },
  { code: 'whitelist:read:org', groupName: 'WHITELIST', description: 'Lihat whitelist IP & desa aplikasi satu organisasi (OPD)' },
  { code: 'whitelist:read:all', groupName: 'WHITELIST', description: 'Lihat seluruh whitelist IP & desa' },
  { code: 'whitelist:create:own', groupName: 'WHITELIST', description: 'Tambah whitelist IP/desa pada aplikasi milik sendiri' },
  { code: 'whitelist:create:org', groupName: 'WHITELIST', description: 'Tambah whitelist IP/desa pada aplikasi satu organisasi (OPD)' },
  { code: 'whitelist:create:all', groupName: 'WHITELIST', description: 'Tambah whitelist IP/desa pada seluruh aplikasi' },
  { code: 'whitelist:update:own', groupName: 'WHITELIST', description: 'Edit whitelist IP/desa aplikasi milik sendiri' },
  { code: 'whitelist:update:org', groupName: 'WHITELIST', description: 'Edit whitelist IP/desa aplikasi satu organisasi (OPD)' },
  { code: 'whitelist:update:all', groupName: 'WHITELIST', description: 'Edit whitelist IP/desa seluruh aplikasi' },
  { code: 'whitelist:delete:own', groupName: 'WHITELIST', description: 'Hapus whitelist IP/desa aplikasi milik sendiri' },
  { code: 'whitelist:delete:org', groupName: 'WHITELIST', description: 'Hapus whitelist IP/desa aplikasi satu organisasi (OPD)' },
  { code: 'whitelist:delete:all', groupName: 'WHITELIST', description: 'Hapus whitelist IP/desa seluruh aplikasi' },

  // Modul: Kredensial OAuth (credentials)
  { code: 'credentials:read:own', groupName: 'CREDENTIALS', description: 'Lihat daftar kredensial aplikasi milik sendiri' },
  { code: 'credentials:read:org', groupName: 'CREDENTIALS', description: 'Lihat daftar kredensial aplikasi satu organisasi (OPD)' },
  { code: 'credentials:read:all', groupName: 'CREDENTIALS', description: 'Lihat seluruh daftar kredensial aplikasi' },
  { code: 'credentials:reveal:own', groupName: 'CREDENTIALS', description: 'Buka/dekripsi Client Secret aplikasi milik sendiri' },
  { code: 'credentials:reveal:org', groupName: 'CREDENTIALS', description: 'Buka/dekripsi Client Secret aplikasi satu organisasi (OPD)' },
  { code: 'credentials:reveal:all', groupName: 'CREDENTIALS', description: 'Buka/dekripsi seluruh Client Secret' },
  { code: 'credentials:rotate:own', groupName: 'CREDENTIALS', description: 'Rotasi Client Secret aplikasi milik sendiri' },
  { code: 'credentials:rotate:org', groupName: 'CREDENTIALS', description: 'Rotasi Client Secret aplikasi satu organisasi (OPD)' },
  { code: 'credentials:rotate:all', groupName: 'CREDENTIALS', description: 'Rotasi seluruh Client Secret' },

  // Modul: Manajemen Pengguna (users)
  { code: 'users:read:own', groupName: 'USERS', description: 'Lihat akun sendiri / yang dibuat sendiri' },
  { code: 'users:read:org', groupName: 'USERS', description: 'Lihat pengguna dalam satu organisasi (OPD)' },
  { code: 'users:read:all', groupName: 'USERS', description: 'Lihat seluruh pengguna' },
  { code: 'users:create', groupName: 'USERS', description: 'Tambah pengguna baru' },
  { code: 'users:update:own', groupName: 'USERS', description: 'Edit pengguna sendiri / yang dibuat sendiri' },
  { code: 'users:update:org', groupName: 'USERS', description: 'Edit pengguna satu organisasi (OPD)' },
  { code: 'users:update:all', groupName: 'USERS', description: 'Edit seluruh pengguna' },
  { code: 'users:delete:own', groupName: 'USERS', description: 'Hapus pengguna yang dibuat sendiri' },
  { code: 'users:delete:org', groupName: 'USERS', description: 'Hapus pengguna satu organisasi (OPD)' },
  { code: 'users:delete:all', groupName: 'USERS', description: 'Hapus seluruh pengguna' },

  // Modul: Master Organisasi (organizations)
  { code: 'organizations:read:own', groupName: 'ORGANIZATIONS', description: 'Lihat organisasi yang dibuat sendiri' },
  { code: 'organizations:read:org', groupName: 'ORGANIZATIONS', description: 'Lihat organisasi (OPD) sendiri' },
  { code: 'organizations:read:all', groupName: 'ORGANIZATIONS', description: 'Lihat seluruh master organisasi' },
  { code: 'organizations:create', groupName: 'ORGANIZATIONS', description: 'Tambah organisasi / OPD baru' },
  { code: 'organizations:update:own', groupName: 'ORGANIZATIONS', description: 'Edit organisasi yang dibuat sendiri' },
  { code: 'organizations:update:org', groupName: 'ORGANIZATIONS', description: 'Edit organisasi (OPD) sendiri' },
  { code: 'organizations:update:all', groupName: 'ORGANIZATIONS', description: 'Edit seluruh organisasi' },
  { code: 'organizations:delete:own', groupName: 'ORGANIZATIONS', description: 'Hapus organisasi yang dibuat sendiri' },
  { code: 'organizations:delete:org', groupName: 'ORGANIZATIONS', description: 'Hapus organisasi (OPD) sendiri' },
  { code: 'organizations:delete:all', groupName: 'ORGANIZATIONS', description: 'Hapus seluruh organisasi' },

  // Modul: Peran & Hak Akses (roles)
  { code: 'roles:read:all', groupName: 'ROLES', description: 'Lihat seluruh peran & hak akses' },
  { code: 'roles:create', groupName: 'ROLES', description: 'Tambah peran baru' },
  { code: 'roles:update:all', groupName: 'ROLES', description: 'Edit peran & matriks hak akses' },
  { code: 'roles:delete:all', groupName: 'ROLES', description: 'Hapus peran kustom' },
];

export function isSuperAdmin(user?: AuthenticatedDashboardUser | null): boolean {
  return Boolean(user?.roles?.includes('SUPER_ADMIN'));
}

export function hasActionPermission(
  user: AuthenticatedDashboardUser | undefined | null,
  permissionCode: string,
): boolean {
  if (!user || user.type !== 'DASHBOARD_USER') return false;
  if (isSuperAdmin(user)) return true;
  return Boolean(user.permissions?.includes(permissionCode));
}

/**
 * Menentukan tingkat cakupan data tertinggi ('all' > 'org' > 'own' > 'none')
 * yang dimiliki user untuk suatu modul & aksi.
 */
export function resolveScope(
  user: AuthenticatedDashboardUser | undefined | null,
  module: string,
  action: string,
): DataScope {
  if (!user || user.type !== 'DASHBOARD_USER') return 'none';
  if (isSuperAdmin(user)) return 'all';

  const perms = user.permissions || [];
  if (perms.includes(`${module}:${action}:all`)) return 'all';
  if (perms.includes(`${module}:${action}:org`)) return 'org';
  if (perms.includes(`${module}:${action}:own`)) return 'own';
  return 'none';
}

/**
 * Mengambil cakupan data tertinggi dari beberapa kombinasi (modul, aksi).
 */
export function resolveBestScope(
  user: AuthenticatedDashboardUser | undefined | null,
  pairs: Array<[string, string]>,
): DataScope {
  let best: DataScope = 'none';
  for (const [mod, act] of pairs) {
    const current = resolveScope(user, mod, act);
    if (SCOPE_RANK[current] > SCOPE_RANK[best]) {
      best = current;
    }
  }
  return best;
}

/**
 * Membangun klausa `where` Prisma untuk query list berdasarkan DataScope.
 * Catatan: Record lama yang memiliki organizationId=null & createdByUserId=null
 * secara otomatis hanya dapat diakses oleh scope 'all'.
 */
export function buildOwnershipWhere(
  scope: DataScope,
  user: AuthenticatedDashboardUser,
  options?: {
    selfIdMatch?: boolean;
    orgSelfIdMatch?: boolean;
  },
): Record<string, any> {
  if (scope === 'none') {
    throw new ForbiddenException(
      'Anda tidak memiliki hak akses untuk melihat data pada modul ini.',
    );
  }

  if (scope === 'all') {
    return {};
  }

  if (scope === 'org') {
    if (!user.organizationId) {
      // User belum dikaitkan ke organisasi mana pun -> tidak bisa melihat record org mana pun (data lama hanya untuk 'all')
      return { id: '__NO_ORGANIZATION_ASSIGNED__' };
    }
    if (options?.orgSelfIdMatch) {
      return { id: user.organizationId };
    }
    return { organizationId: user.organizationId };
  }

  // scope === 'own'
  if (options?.selfIdMatch) {
    return {
      OR: [{ id: user.id }, { createdByUserId: user.id }],
    };
  }
  return { createdByUserId: user.id };
}

/**
 * Memvalidasi apakah user berhak mengakses/mengubah/menghapus record tunggal tertentu.
 */
export function assertRecordScope(
  scope: DataScope,
  user: AuthenticatedDashboardUser,
  record: {
    id?: string;
    organizationId?: string | null;
    createdByUserId?: string | null;
  },
  options?: {
    selfIdMatch?: boolean;
    orgSelfIdMatch?: boolean;
    actionLabel?: string;
  },
): void {
  const actionLabel = options?.actionLabel || 'mengakses';

  if (scope === 'none') {
    throw new ForbiddenException(
      `Anda tidak memiliki izin untuk ${actionLabel} data ini.`,
    );
  }

  if (scope === 'all') {
    return;
  }

  if (scope === 'org') {
    const allowed = options?.orgSelfIdMatch
      ? Boolean(user.organizationId && record.id === user.organizationId)
      : Boolean(
          user.organizationId && record.organizationId === user.organizationId,
        );

    if (!allowed) {
      throw new ForbiddenException(
        `Akses ditolak. Anda hanya diizinkan ${actionLabel} data milik organisasi Anda.`,
      );
    }
    return;
  }

  // scope === 'own'
  const allowed = options?.selfIdMatch
    ? record.id === user.id || record.createdByUserId === user.id
    : record.createdByUserId === user.id;

  if (!allowed) {
    throw new ForbiddenException(
      `Akses ditolak. Anda hanya diizinkan ${actionLabel} data milik Anda sendiri.`,
    );
  }
}
