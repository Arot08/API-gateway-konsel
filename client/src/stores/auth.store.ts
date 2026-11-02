import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { AuthUser } from '@/types/auth.types';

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

  function hasPermission(permission: string): boolean {
    return userPermissions.value.includes(permission) || isSuperAdmin.value;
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
  };
});

