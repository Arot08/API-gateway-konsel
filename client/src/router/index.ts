import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth.store';
import { useAppStore } from '@/stores/app.store';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard',
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/pages/auth/LoginPage.vue'),
    meta: {
      title: 'Masuk Portal',
      guestOnly: true,
    },
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/pages/dashboard/DashboardPage.vue'),
    meta: {
      title: 'Dashboard Utama',
      requiresAuth: true,
      permission: 'menu:dashboard',
    },
  },
  {
    path: '/applications',
    name: 'ApplicationsList',
    component: () => import('@/pages/applications/ApplicationsListPage.vue'),
    meta: {
      title: 'Manajemen Aplikasi Terdaftar',
      requiresAuth: true,
      permission: 'menu:applications',
    },
  },
  {
    path: '/applications/:id',
    name: 'ApplicationDetail',
    component: () => import('@/pages/applications/ApplicationDetailPage.vue'),
    meta: {
      title: 'Detail Aplikasi Terdaftar',
      requiresAuth: true,
      permission: 'menu:applications',
    },
  },
  {
    path: '/whitelist',
    name: 'Whitelist',
    component: () => import('@/pages/whitelist/WhitelistPage.vue'),
    meta: {
      title: 'Whitelist IP & Akses Desa',
      requiresAuth: true,
      permission: 'menu:whitelist',
    },
  },
  {
    path: '/credentials',
    name: 'Credentials',
    component: () => import('@/pages/credentials/CredentialsPage.vue'),
    meta: {
      title: 'Kredensial & OAuth 2.0',
      requiresAuth: true,
      permission: 'menu:credentials',
    },
  },
  {
    path: '/monitoring',
    name: 'Monitoring',
    component: () => import('@/pages/monitoring/MonitoringPage.vue'),
    meta: {
      title: 'Monitoring Layanan & Database',
      requiresAuth: true,
      permission: 'menu:monitoring',
    },
  },
  {
    path: '/siskeudes',
    name: 'Siskeudes',
    component: () => import('@/pages/siskeudes/SiskeudesPage.vue'),
    meta: {
      title: 'Eksplorasi Data SISKEUDES 2025',
      requiresAuth: true,
      permission: 'menu:siskeudes',
    },
  },
  {
    path: '/organizations',
    name: 'Organizations',
    component: () => import('@/pages/organizations/OrganizationsPage.vue'),
    meta: {
      title: 'Master Organisasi / OPD',
      requiresAuth: true,
      permission: 'menu:organizations',
    },
  },
  {
    path: '/users',
    name: 'Users',
    component: () => import('@/pages/users/UsersPage.vue'),
    meta: {
      title: 'Manajemen Pengguna',
      requiresAuth: true,
      permission: 'menu:users',
    },
  },
  {
    path: '/roles',
    name: 'Roles',
    component: () => import('@/pages/roles/RolesPage.vue'),
    meta: {
      title: 'Peran & Hak Akses Menu',
      requiresAuth: true,
      permission: 'menu:roles',
    },
  },
  {
    path: '/audit',
    name: 'Audit',
    component: () => import('@/pages/audit/AuditPage.vue'),
    meta: {
      title: 'Audit Trail Aktivitas',
      requiresAuth: true,
      permission: 'menu:audit',
    },
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/pages/settings/SettingsPage.vue'),
    meta: {
      title: 'Pengaturan & Informasi Sistem',
      requiresAuth: true,
      permission: 'menu:settings',
    },
  },
  {
    path: '/design-system',
    name: 'DesignSystem',
    component: () => import('@/pages/HomePlaceholder.vue'),
    meta: {
      title: 'Katalog Komponen Design System',
      requiresAuth: false,
    },
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/pages/errors/ForbiddenPage.vue'),
    meta: {
      title: 'Akses Ditolak',
    },
  },
  {
    path: '/500',
    name: 'ServerError',
    component: () => import('@/pages/errors/ServerErrorPage.vue'),
    meta: {
      title: 'Server Error',
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/pages/errors/NotFoundPage.vue'),
    meta: {
      title: 'Halaman Tidak Ditemukan',
    },
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

// Global Navigation Guard
router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore();
  const appStore = useAppStore();

  // Set Title Halaman
  const pageTitle = (to.meta.title as string) || 'Portal API';
  appStore.setPageTitle(pageTitle);

  // Proteksi rute yang membutuhkan login
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return next({
      path: '/login',
      query: { redirect: to.fullPath },
    });
  }

  // Pengalihan untuk guestOnly (misal sudah login tidak perlu buka /login)
  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return next('/dashboard');
  }

  // Proteksi hak akses peran / izin menu client
  if (to.meta.permission && !authStore.hasPermission(to.meta.permission as string)) {
    return next('/403');
  }

  next();
});

export default router;
