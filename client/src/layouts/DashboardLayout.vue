<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '@/stores/app.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  LayoutDashboard,
  Layers,
  Building2,
  ShieldCheck,
  KeyRound,
  Database,
  Activity,
  Users,
  FileText,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Shield,
  User,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next';
import ConfirmModal from '@/components/common/ConfirmModal.vue';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const authStore = useAuthStore();

const showLogoutModal = ref(false);

interface NavigationItem {
  name: string;
  path: string;
  icon: any;
  badge?: string;
  permission?: string;
}

interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

const menuGroups: NavigationGroup[] = [
  {
    title: 'Ringkasan Utama',
    items: [
      {
        name: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        permission: 'menu:dashboard',
      },
    ],
  },
  {
    title: 'Manajemen Integrasi',
    items: [
      {
        name: 'Aplikasi Terdaftar',
        path: '/applications',
        icon: Layers,
        permission: 'menu:applications',
      },
      {
        name: 'Whitelist Akses',
        path: '/whitelist',
        icon: ShieldCheck,
        permission: 'menu:whitelist',
      },
      {
        name: 'Kredensial & OAuth',
        path: '/credentials',
        icon: KeyRound,
        permission: 'menu:credentials',
      },
    ],
  },
  {
    title: 'Siskeudes & Operasional',
    items: [
      {
        name: 'Data SISKEUDES',
        path: '/siskeudes',
        icon: Database,
        badge: '2025',
        permission: 'menu:siskeudes',
      },
      {
        name: 'Monitoring API',
        path: '/monitoring',
        icon: Activity,
        permission: 'menu:monitoring',
      },
    ],
  },
  {
    title: 'Tata Kelola Sistem',
    items: [
      {
        name: 'Master Organisasi',
        path: '/organizations',
        icon: Building2,
        permission: 'menu:organizations',
      },
      {
        name: 'Manajemen Pengguna',
        path: '/users',
        icon: Users,
        permission: 'menu:users',
      },
      {
        name: 'Peran & Hak Akses',
        path: '/roles',
        icon: ShieldCheck,
        permission: 'menu:roles',
      },
      {
        name: 'Audit Aktivitas',
        path: '/audit',
        icon: FileText,
        permission: 'menu:audit',
      },
      {
        name: 'Pengaturan',
        path: '/settings',
        icon: Settings,
        permission: 'menu:settings',
      },
    ],
  },
];

const visibleMenuGroups = computed(() => {
  return menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!item.permission) return true;
        return authStore.hasPermission(item.permission);
      }),
    }))
    .filter((group) => group.items.length > 0);
});

function isItemActive(path: string): boolean {
  if (path === '/dashboard') {
    return route.path === '/dashboard' || route.path === '/';
  }
  return route.path.startsWith(path);
}

function handleLogout() {
  authStore.clearAuth();
  showLogoutModal.value = false;
  router.push('/login');
}

const currentBreadcrumb = computed(() => {
  for (const group of visibleMenuGroups.value) {
    for (const item of group.items) {
      if (isItemActive(item.path)) {
        return item.name;
      }
    }
  }
  return appStore.pageTitle;
});
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
    <!-- Mobile Drawer Backdrop -->
    <div
      v-if="appStore.mobileSidebarOpen"
      class="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
      @click="appStore.toggleMobileSidebar"
    />

    <div class="flex flex-1 overflow-hidden">
      <!-- SIDEBAR -->
      <aside
        :class="[
          'fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-900 text-white transition-all duration-200 border-r border-slate-800 lg:static',
          appStore.sidebarOpen ? 'lg:w-64' : 'lg:w-20',
          appStore.mobileSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0',
        ]"
      >
        <!-- Sidebar Header: Logo & Branding -->
        <div class="h-16 flex items-center justify-between px-4 border-b border-slate-800/80 bg-slate-950/60">
          <div class="flex items-center gap-3 overflow-hidden">
            <div class="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Shield class="w-5 h-5" />
            </div>
            <div
              v-if="appStore.sidebarOpen"
              class="truncate leading-tight"
            >
              <span class="block text-xs font-bold tracking-wider text-slate-200 uppercase">
                Gateway Konsel
              </span>
              <span class="block text-[10px] text-slate-400 font-medium">
                Pemerintah Kab. Konawe Selatan
              </span>
            </div>
          </div>

          <!-- Close button on Mobile -->
          <button
            type="button"
            class="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            @click="appStore.toggleMobileSidebar"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Navigation Menus -->
        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div
            v-for="(group, idx) in visibleMenuGroups"
            :key="idx"
            class="space-y-1"
          >
            <h4
              v-if="appStore.sidebarOpen"
              class="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2"
            >
              {{ group.title }}
            </h4>
            <div
              v-else
              class="h-2"
            />

            <router-link
              v-for="item in group.items"
              :key="item.path"
              :to="item.path"
              :class="[
                'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all group select-none',
                isItemActive(item.path)
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80',
                !appStore.sidebarOpen ? 'justify-center px-2' : '',
              ]"
              :title="!appStore.sidebarOpen ? item.name : undefined"
              @click="appStore.mobileSidebarOpen = false"
            >
              <component
                :is="item.icon"
                :class="[
                  'w-4 h-4 shrink-0 transition-transform group-hover:scale-105',
                  isItemActive(item.path) ? 'text-white' : 'text-slate-400 group-hover:text-slate-200',
                ]"
              />
              <span
                v-if="appStore.sidebarOpen"
                class="truncate flex-1"
              >
                {{ item.name }}
              </span>
              <span
                v-if="appStore.sidebarOpen && item.badge"
                class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-blue-300 border border-slate-700"
              >
                {{ item.badge }}
              </span>
            </router-link>
          </div>
        </nav>

        <!-- Sidebar Footer / Collapse toggle -->
        <div class="p-3 border-t border-slate-800/80 bg-slate-950/40 flex items-center justify-between">
          <div
            v-if="appStore.sidebarOpen"
            class="flex items-center gap-2.5 overflow-hidden"
          >
            <div class="w-8 h-8 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 border border-slate-700">
              <User class="w-4 h-4" />
            </div>
            <div class="truncate text-xs">
              <p class="font-semibold text-slate-200 truncate">
                {{ authStore.user?.fullName || 'Operator Konsel' }}
              </p>
              <p class="text-[10px] text-slate-400 truncate">
                {{ authStore.user?.roles?.[0] || 'Tamu / Operator' }}
              </p>
            </div>
          </div>

          <button
            type="button"
            class="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors mx-auto lg:mx-0"
            :title="appStore.sidebarOpen ? 'Ciutkan sidebar' : 'Perluas sidebar'"
            @click="appStore.toggleSidebar"
          >
            <PanelLeftClose
              v-if="appStore.sidebarOpen"
              class="w-4 h-4"
            />
            <PanelLeftOpen
              v-else
              class="w-4 h-4"
            />
          </button>
        </div>
      </aside>

      <!-- MAIN CONTAINER (Topbar + Main Content + Footer) -->
      <div class="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <!-- TOPBAR / HEADER -->
        <header class="h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-2xs">
          <div class="flex items-center gap-3">
            <!-- Mobile Menu Toggle -->
            <button
              type="button"
              class="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Buka navigasi"
              @click="appStore.toggleMobileSidebar"
            >
              <Menu class="w-5 h-5" />
            </button>

            <!-- Breadcrumbs -->
            <nav
              class="flex items-center gap-2 text-xs text-slate-500 font-medium"
              aria-label="Breadcrumb"
            >
              <span class="text-slate-400">Portal API</span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-300" />
              <span class="text-slate-900 font-semibold truncate">{{ currentBreadcrumb }}</span>
            </nav>
          </div>

          <!-- Topbar Actions -->
          <div class="flex items-center gap-3">
            <span class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              SISKEUDES 2025
            </span>

            <!-- Logout Button -->
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 hover:border-red-200 transition-colors"
              @click="showLogoutModal = true"
            >
              <LogOut class="w-3.5 h-3.5" />
              <span class="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <!-- MAIN CONTENT AREA -->
        <main class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <slot />
        </main>

        <!-- FOOTER -->
        <footer class="py-4 px-6 border-t border-slate-200 text-xs text-slate-500 bg-white flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>&copy; 2026 Pemerintah Kabupaten Konawe Selatan. Seluruh Hak Cipta Dilindungi.</span>
          <div class="flex items-center gap-4 text-slate-400">
            <span>Siskeudes API Gateway v1.0.0</span>
            <span>•</span>
            <span class="font-mono text-[11px]">MSSQLSERVER01</span>
          </div>
        </footer>
      </div>
    </div>

    <!-- Modal Konfirmasi Logout -->
    <ConfirmModal
      :open="showLogoutModal"
      title="Keluar dari Dashboard"
      message="Apakah Anda yakin ingin mengakhiri sesi dashboard API Gateway ini? Anda harus masuk kembali untuk mengelola integrasi."
      confirm-text="Ya, Keluar"
      cancel-text="Batal"
      variant="danger"
      @update:open="showLogoutModal = $event"
      @confirm="handleLogout"
    />
  </div>
</template>

