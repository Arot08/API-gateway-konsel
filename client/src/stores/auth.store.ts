import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { AuthUser } from '@/types/auth.types';
import type { DataScope } from '@/types/user.types';

const MENU_TO_READ_MODULE: Record<string, string> = {
  'menu:applications': 'applications',
  'menu:whitelist': 'whitelist',
  'menu:credentials': 'credentials',
  'menu:users': 'users',
  'menu:organizations': 'organizations',
  'menu:roles': 'roles',
};

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('access_token'));
  const refreshToken = ref<string | null>(localStorage.getItem('refresh_token'));
  const user = ref<AuthUser | null>(
    localStorage.getItem('auth_user')
      ? JSON.parse(localStorage.getItem('auth_user') as string)
      : null,
  );

  const isAuthenticated = computed(() => Boolean(token.value));
  const isSuperAdmin = computed(() => user.value?.roles.includes('SUPER_ADMIN') ?? false);
  const userPermissions = computed(() => user.value?.permissions ?? []);

  function setAuth(data: { accessToken: string; refreshToken: string; user: AuthUser }) {
    token.value = data.accessToken;
    refreshToken.value = data.refreshToken;
    user.value = data.user;

    localStorage.setItem('access_token', data.accessToken);
    localStorage.setItem('refresh_token', data.refreshToken);
    localStorage.setItem('auth_user', JSON.stringify(data.user));
  }

  function clearAuth() {
    token.value = null;
    refreshToken.value = null;
    user.value = null;

    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('auth_user');
  }

  /**
   * Mendapatkan tingkat scope tertinggi ('all' > 'org' > 'own' > 'none') untuk modul & aksi tertentu.
   */
  function getScope(module: string, action: string): DataScope {
    if (isSuperAdmin.value) return 'all';
    const perms = userPermissions.value;
    if (perms.includes(`${module}:${action}:all`)) return 'all';
    if (perms.includes(`${module}:${action}:org`)) return 'org';
    if (perms.includes(`${module}:${action}:own`)) return 'own';
    return 'none';
  }

  /**
   * Mengecek apakah user memiliki izin untuk aksi pada modul (baik boolean maupun berscope).
   */
  function can(module: string, action: string): boolean {
    if (isSuperAdmin.value) return true;
    const perms = userPermissions.value;
    if (perms.includes(`${module}:${action}`)) return true;
    return getScope(module, action) !== 'none';
  }

  /**
   * Mengecek apakah user boleh melakukan aksi terhadap suatu record tertentu berdasarkan scope own/org/all.
   */
  function canAccessRecord(
    module: string,
    action: string,
    record: {
      id?: string;
      organizationId?: string | null;
      createdByUserId?: string | null;
    },
    options?: {
      selfIdMatch?: boolean;
      orgSelfIdMatch?: boolean;
    },
  ): boolean {
    if (isSuperAdmin.value) return true;
    const scope = getScope(module, action);
    if (scope === 'all') return true;
    if (scope === 'none') return false;

    const currentUser = user.value;
    if (!currentUser) return false;

    if (scope === 'org') {
      if (!currentUser.organizationId) return false;
      return options?.orgSelfIdMatch
        ? record.id === currentUser.organizationId
        : record.organizationId === currentUser.organizationId;
    }

    // scope === 'own'
    return options?.selfIdMatch
      ? record.id === currentUser.id || record.createdByUserId === currentUser.id
      : record.createdByUserId === currentUser.id;
  }

  function hasPermission(permission: string): boolean {
    if (isSuperAdmin.value) return true;
    if (userPermissions.value.includes(permission)) return true;

    // Sinkronisasi otomatis menu dengan granular read permission
    const mappedModule = MENU_TO_READ_MODULE[permission];
    if (mappedModule && getScope(mappedModule, 'read') !== 'none') {
      return true;
    }
    return false;
  }

  return {
    token,
    refreshToken,
    user,
    isAuthenticated,
    isSuperAdmin,
    userPermissions,
    setAuth,
    clearAuth,
    hasPermission,
    getScope,
    can,
    canAccessRecord,
  };
});
