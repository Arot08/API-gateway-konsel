<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseSelect from '@/components/common/BaseSelect.vue';
import BaseBadge, { type BadgeVariant } from '@/components/common/BaseBadge.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import { userService } from '@/services/user.service';
import { organizationService } from '@/services/organization.service';
import type { OrganizationOption } from '@/types/organization.types';
import {
  CLIENT_MENUS,
  type UserItem,
  type RoleItem,
  type UpdateUserPayload,
} from '@/types/user.types';
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Edit2,
  Trash2,
  CheckCircle2,
  Shield,
  Layers,
  Lock,
  ArrowRight,
} from 'lucide-vue-next';

const authStore = useAuthStore();
const notification = useNotificationStore();

// State utama
const loading = ref(false);
const users = ref<UserItem[]>([]);
const roles = ref<RoleItem[]>([]);
const organizationOptions = ref<OrganizationOption[]>([]);
const searchQuery = ref('');
const selectedRoleFilter = ref('');

const canCreateUser = computed(() => authStore.can('users', 'create'));

function canUpdateUser(u: Record<string, any>): boolean {
  return authStore.canAccessRecord('users', 'update', u, { selfIdMatch: true });
}

function canDeleteUser(u: Record<string, any>): boolean {
  return (
    u.id !== authStore.user?.id &&
    authStore.canAccessRecord('users', 'delete', u)
  );
}

// Modal Pengguna
const showCreateUserModal = ref(false);
const showEditUserModal = ref(false);
const showDeleteUserModal = ref(false);
const userToEdit = ref<UserItem | null>(null);
const userToDelete = ref<UserItem | null>(null);
const userSubmitting = ref(false);

const userForm = ref<{
  fullName: string;
  email: string;
  username: string;
  password: string;
  roleId: number;
  organizationId: string;
  isActive: boolean;
}>({
  fullName: '',
  email: '',
  username: '',
  password: '',
  roleId: 2,
  organizationId: '',
  isActive: true,
});

const editUserForm = ref<{
  fullName: string;
  email: string;
  username: string;
  password: string;
  roleId: number;
  organizationId: string;
  isActive: boolean;
}>({
  fullName: '',
  email: '',
  username: '',
  password: '',
  roleId: 2,
  organizationId: '',
  isActive: true,
});

// Kolom Tabel Pengguna
const userColumns: TableColumn[] = [
  { key: 'user', label: 'Pengguna', width: '28%' },
  { key: 'role', label: 'Peran Utama', width: '18%' },
  { key: 'menuAccess', label: 'Akses Menu Client', width: '26%' },
  { key: 'status', label: 'Status', width: '12%' },
  { key: 'actions', label: 'Aksi', headerClass: 'text-right', cellClass: 'text-right', width: '16%' },
];

// Options dropdown peran
const roleSelectOptions = computed(() => {
  return roles.value.map((r) => ({
    label: `${r.name} (${r.description || 'Peran Sistem'})`,
    value: r.id,
  }));
});

const roleFilterOptions = computed(() => {
  return [
    { label: 'Semua Peran', value: '' },
    ...roles.value.map((r) => ({
      label: r.name,
      value: r.name,
    })),
  ];
});

// Filter data pengguna
const filteredUsers = computed(() => {
  return users.value.filter((u) => {
    const q = searchQuery.value.toLowerCase().trim();
    const matchSearch =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q);

    const matchRole =
      !selectedRoleFilter.value ||
      u.roles.some((r) => r.name === selectedRoleFilter.value);

    return matchSearch && matchRole;
  });
});

// Statistik Pengguna
const totalUsersCount = computed(() => users.value.length);
const activeUsersCount = computed(() => users.value.filter((u) => u.isActive).length);
const superAdminCount = computed(
  () => users.value.filter((u) => u.roles.some((r) => r.name === 'SUPER_ADMIN')).length,
);

// Menu preview untuk peran yang dipilih saat membuat user
const selectedRolePreviewMenus = computed(() => {
  const r = roles.value.find((role) => role.id === userForm.value.roleId);
  if (!r) return [];
  if (r.name === 'SUPER_ADMIN') {
    return CLIENT_MENUS.map((m) => m.name);
  }
  const codes = new Set(r.permissions.map((p) => p.code));
  return CLIENT_MENUS.filter((m) => codes.has(m.permissionCode)).map((m) => m.name);
});

// Fetch Data
async function loadData() {
  loading.value = true;
  try {
    const [usersData, rolesData, orgOptions] = await Promise.all([
      userService.getUsers(),
      userService.getRoles(),
      organizationService.getOptions().catch(() => [] as OrganizationOption[]),
    ]);
    users.value = usersData;
    roles.value = rolesData;
    organizationOptions.value = orgOptions;

    // Set default role ID pada form jika ada
    if (rolesData.length > 0 && !userForm.value.roleId) {
      userForm.value.roleId = rolesData[0].id;
    }
  } catch (err: any) {
    notification.error('Gagal Memuat Data', err.message || 'Terjadi kesalahan sistem.');
  } finally {
    loading.value = false;
  }
}

// -------------------------------------------------------------
// USER ACTIONS
// -------------------------------------------------------------

function openCreateUserModal() {
  userForm.value = {
    fullName: '',
    email: '',
    username: '',
    password: '',
    roleId: roles.value.find((r) => r.name === 'ADMIN_OPD')?.id || roles.value[0]?.id || 1,
    organizationId: authStore.user?.organizationId || '',
    isActive: true,
  };
  showCreateUserModal.value = true;
}

async function handleCreateUser() {
  if (!userForm.value.fullName || !userForm.value.email || !userForm.value.username || !userForm.value.password) {
    notification.warning('Data Belum Lengkap', 'Semua bidang wajib diisi.');
    return;
  }

  userSubmitting.value = true;
  try {
    const payload = {
      fullName: userForm.value.fullName.trim(),
      email: userForm.value.email.trim(),
      username: userForm.value.username.trim(),
      password: userForm.value.password,
      roleId: Number(userForm.value.roleId),
      organizationId: userForm.value.organizationId || null,
      isActive: userForm.value.isActive,
    };
    await userService.createUser(payload);
    notification.success('Pengguna Berhasil Ditambahkan', `Akun ${userForm.value.username} telah dibuat.`);
    showCreateUserModal.value = false;
    await loadData();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal menambahkan pengguna.';
    notification.error('Gagal Tambah Pengguna', Array.isArray(msg) ? msg.join(', ') : msg);
  } finally {
    userSubmitting.value = false;
  }
}

function openEditUserModal(user: any) {
  userToEdit.value = user as UserItem;
  editUserForm.value = {
    fullName: user.fullName,
    email: user.email,
    username: user.username,
    password: '',
    roleId: user.roles?.[0]?.id || roles.value[0]?.id || 1,
    organizationId: user.organizationId || '',
    isActive: user.isActive,
  };
  showEditUserModal.value = true;
}

async function handleUpdateUser() {
  if (!userToEdit.value) return;

  userSubmitting.value = true;
  try {
    const payload: UpdateUserPayload = {
      fullName: editUserForm.value.fullName.trim(),
      email: editUserForm.value.email.trim(),
      username: editUserForm.value.username.trim(),
      roleId: Number(editUserForm.value.roleId),
      organizationId: editUserForm.value.organizationId || null,
      isActive: editUserForm.value.isActive,
    };
    if (editUserForm.value.password && editUserForm.value.password.trim().length >= 8) {
      payload.password = editUserForm.value.password.trim();
    }

    await userService.updateUser(userToEdit.value.id, payload);
    notification.success('Data Diperbarui', `Akun ${userToEdit.value.username} berhasil diubah.`);
    showEditUserModal.value = false;
    await loadData();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal memperbarui pengguna.';
    notification.error('Gagal Update Pengguna', Array.isArray(msg) ? msg.join(', ') : msg);
  } finally {
    userSubmitting.value = false;
  }
}

async function handleToggleStatus(user: any) {
  try {
    const newStatus = !user.isActive;
    await userService.toggleStatus(user.id, newStatus);
    user.isActive = newStatus;
    notification.success(
      'Status Diubah',
      `Akun ${user.username} kini ${newStatus ? 'aktif' : 'dinonaktifkan'}.`,
    );
  } catch (err: any) {
    notification.error('Gagal Ubah Status', err.message || 'Terjadi kesalahan sistem.');
  }
}

function confirmDeleteUser(user: any) {
  userToDelete.value = user as UserItem;
  showDeleteUserModal.value = true;
}

async function handleDeleteUser() {
  if (!userToDelete.value) return;

  try {
    await userService.deleteUser(userToDelete.value.id);
    notification.success('Pengguna Dihapus', `Akun ${userToDelete.value.username} berhasil dihapus.`);
    showDeleteUserModal.value = false;
    await loadData();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal menghapus pengguna.';
    notification.error('Gagal Hapus', msg);
  }
}

// Helpers
function getRoleBadgeVariant(roleName: string): BadgeVariant {
  if (roleName === 'SUPER_ADMIN') return 'danger';
  if (roleName === 'ADMIN_OPD') return 'info';
  if (roleName === 'AUDITOR') return 'warning';
  return 'neutral';
}

function getGrantedMenuCount(user: any): number {
  if (user.roles?.some((r: any) => r.name === 'SUPER_ADMIN')) {
    return CLIENT_MENUS.length;
  }
  const codes = new Set(user.permissions || []);
  return CLIENT_MENUS.filter((m) => codes.has(m.permissionCode)).length;
}

function getAccessibleMenuNames(user: any): string[] {
  if (user.roles?.some((r: any) => r.name === 'SUPER_ADMIN')) {
    return ['Semua Menu (Akses Penuh)'];
  }
  const codes = new Set(user.permissions || []);
  return CLIENT_MENUS.filter((m) => codes.has(m.permissionCode)).map((m) => m.name);
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-800">
              Tata Kelola Akses & Identitas
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Manajemen Pengguna Portal
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Daftarkan dan kelola akun pengguna portal API Gateway serta hubungkan ke peran akses yang sesuai.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadData"
          >
            <RefreshCw class="w-4 h-4 mr-1.5" />
            Refresh
          </BaseButton>

          <router-link
            to="/roles"
            class="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors"
          >
            <Shield class="w-3.5 h-3.5 text-blue-600" />
            Kelola Peran & Akses Menu
            <ArrowRight class="w-3.5 h-3.5 ml-0.5" />
          </router-link>

          <BaseButton
            v-if="canCreateUser"
            variant="primary"
            size="sm"
            @click="openCreateUserModal"
          >
            <UserPlus class="w-4 h-4 mr-1.5" />
            Tambah Pengguna
          </BaseButton>
        </div>
      </div>

      <!-- Quick Metrics Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <BaseCard class="border-l-4 border-l-blue-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Pengguna
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ totalUsersCount }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>

        <BaseCard class="border-l-4 border-l-emerald-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Pengguna Aktif
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ activeUsersCount }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>

        <BaseCard class="border-l-4 border-l-purple-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Peran Terdaftar
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ roles.length }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Shield class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>

        <BaseCard class="border-l-4 border-l-amber-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Super Admin
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ superAdminCount }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Lock class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>
      </div>

      <!-- Filter & Search Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
        <div class="flex-1 max-w-md relative">
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Cari nama lengkap, username, atau email..."
            class="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50/50"
          >
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <span class="text-xs text-slate-500 font-medium shrink-0">Filter Peran:</span>
          <select
            v-model="selectedRoleFilter"
            class="text-xs py-1.5 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option
              v-for="opt in roleFilterOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>

      <!-- Tabel Pengguna -->
      <BaseCard :padding="false">
        <DataTable
          :columns="userColumns"
          :items="filteredUsers"
          :loading="loading"
          empty-title="Pengguna Tidak Ditemukan"
          empty-description="Tidak ada pengguna yang cocok dengan kriteria pencarian Anda."
        >
          <!-- Cell: User Info -->
          <template #cell(user)="{ item }">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                {{ (item.fullName || 'U')[0].toUpperCase() }}
              </div>
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                  {{ item.fullName }}
                  <span
                    v-if="item.id === authStore.user?.id"
                    class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 text-blue-700"
                  >
                    Anda
                  </span>
                </div>
                <div class="text-[11px] text-slate-500 truncate font-mono">
                  @{{ item.username }} &bull; {{ item.email }}
                </div>
                <div
                  v-if="item.organization"
                  class="text-[10px] text-indigo-700 font-medium mt-0.5 truncate"
                >
                  {{ item.organization.code }} &mdash; {{ item.organization.name }}
                </div>
              </div>
            </div>
          </template>

          <!-- Cell: Role -->
          <template #cell(role)="{ item }">
            <div class="flex flex-wrap gap-1">
              <BaseBadge
                v-for="r in item.roles"
                :key="r.id"
                :variant="getRoleBadgeVariant(r.name)"
                size="sm"
              >
                {{ r.name }}
              </BaseBadge>
            </div>
          </template>

          <!-- Cell: Menu Access -->
          <template #cell(menuAccess)="{ item }">
            <div class="space-y-1">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-semibold text-slate-700">
                  {{ getGrantedMenuCount(item) }} dari {{ CLIENT_MENUS.length }} Menu
                </span>
                <span class="text-[10px] text-slate-400">diizinkan</span>
              </div>
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="m in getAccessibleMenuNames(item).slice(0, 3)"
                  :key="m"
                  class="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 font-medium"
                >
                  {{ m }}
                </span>
                <span
                  v-if="getAccessibleMenuNames(item).length > 3"
                  class="px-1.5 py-0.5 rounded text-[10px] bg-slate-200 text-slate-700 font-bold"
                >
                  +{{ getAccessibleMenuNames(item).length - 3 }} lainnya
                </span>
              </div>
            </div>
          </template>

          <!-- Cell: Status -->
          <template #cell(status)="{ item }">
            <button
              type="button"
              :disabled="!canUpdateUser(item)"
              :title="canUpdateUser(item) ? (item.isActive ? 'Klik untuk nonaktifkan akun' : 'Klik untuk aktifkan akun') : 'Tidak memiliki izin ubah status'"
              class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold transition-all"
              :class="[
                item.isActive
                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                  : 'bg-rose-100 text-rose-800 hover:bg-rose-200',
                canUpdateUser(item) ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed',
              ]"
              @click="canUpdateUser(item) && handleToggleStatus(item)"
            >
              <span
                class="w-1.5 h-1.5 rounded-full"
                :class="item.isActive ? 'bg-emerald-600' : 'bg-rose-600'"
              />
              {{ item.isActive ? 'Aktif' : 'Nonaktif' }}
            </button>
          </template>

          <!-- Cell: Actions -->
          <template #cell(actions)="{ item }">
            <div class="flex items-center justify-end gap-1">
              <button
                v-if="canUpdateUser(item)"
                type="button"
                title="Edit Pengguna"
                class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                @click="openEditUserModal(item)"
              >
                <Edit2 class="w-3.5 h-3.5" />
              </button>
              <button
                v-if="canDeleteUser(item)"
                type="button"
                title="Hapus Pengguna"
                class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                @click="confirmDeleteUser(item)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </template>
        </DataTable>
      </BaseCard>
    </div>

    <!-- ========================================================= -->
    <!-- MODAL: TAMBAH PENGGUNA BARU -->
    <!-- ========================================================= -->
    <BaseModal
      v-model:open="showCreateUserModal"
      title="Tambah Pengguna Baru"
      subtitle="Daftarkan akun operator atau admin baru dan tentukan peran aksesnya"
      size="md"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleCreateUser"
      >
        <BaseInput
          v-model="userForm.fullName"
          label="Nama Lengkap"
          placeholder="cth: Ahmad Fauzi S.Kom"
          required
        />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <BaseInput
            v-model="userForm.username"
            label="Username"
            placeholder="cth: ahmadfauzi"
            required
          />
          <BaseInput
            v-model="userForm.email"
            type="email"
            label="Email Instansi / Pribadi"
            placeholder="cth: ahmad@konselkab.go.id"
            required
          />
        </div>

        <BaseInput
          v-model="userForm.password"
          type="password"
          label="Kata Sandi Akun"
          placeholder="Minimal 6 karakter"
          hint="Gunakan kombinasi huruf, angka, dan simbol untuk keamanan"
          required
        />

        <BaseSelect
          v-model="userForm.roleId"
          :options="roleSelectOptions"
          label="Pilih Peran (Role)"
          required
        />

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">
            Organisasi / OPD (Opsional)
          </label>
          <select
            v-model="userForm.organizationId"
            class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">
              -- Tidak Terikat Organisasi (Pusat / Global) --
            </option>
            <option
              v-for="org in organizationOptions"
              :key="org.id"
              :value="org.id"
            >
              [{{ org.code }}] {{ org.name }} ({{ org.type }})
            </option>
          </select>
        </div>

        <!-- Live Preview Menu Yang Bisa Diakses Oleh Peran Ini -->
        <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
          <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
            <Layers class="w-3.5 h-3.5 text-blue-600" />
            Pratinjau Menu Yang Dapat Diakses Peran Ini:
          </div>
          <div class="flex flex-wrap gap-1">
            <span
              v-for="menuName in selectedRolePreviewMenus"
              :key="menuName"
              class="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800"
            >
              {{ menuName }}
            </span>
            <span
              v-if="selectedRolePreviewMenus.length === 0"
              class="text-xs text-slate-400 italic"
            >
              Belum ada menu yang diizinkan untuk peran ini.
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-2">
          <input
            id="create-user-status"
            v-model="userForm.isActive"
            type="checkbox"
            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
          >
          <label
            for="create-user-status"
            class="text-xs font-semibold text-slate-700 select-none cursor-pointer"
          >
            Aktifkan akun ini segera setelah dibuat
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
          <BaseButton
            type="button"
            variant="outline"
            size="sm"
            @click="showCreateUserModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="primary"
            size="sm"
            :loading="userSubmitting"
          >
            Simpan Pengguna
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- ========================================================= -->
    <!-- MODAL: EDIT PENGGUNA -->
    <!-- ========================================================= -->
    <BaseModal
      v-model:open="showEditUserModal"
      title="Edit Data Pengguna"
      subtitle="Perbarui data akun, peran, atau setel ulang kata sandi pengguna"
      size="md"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleUpdateUser"
      >
        <BaseInput
          v-model="editUserForm.fullName"
          label="Nama Lengkap"
          required
        />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <BaseInput
            v-model="editUserForm.username"
            label="Username"
            required
          />
          <BaseInput
            v-model="editUserForm.email"
            type="email"
            label="Email"
            required
          />
        </div>

        <BaseSelect
          v-model="editUserForm.roleId"
          :options="roleSelectOptions"
          label="Peran Pengguna"
          required
        />

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">
            Organisasi / OPD
          </label>
          <select
            v-model="editUserForm.organizationId"
            class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">
              -- Tidak Terikat Organisasi (Pusat / Global) --
            </option>
            <option
              v-for="org in organizationOptions"
              :key="org.id"
              :value="org.id"
            >
              [{{ org.code }}] {{ org.name }} ({{ org.type }})
            </option>
          </select>
        </div>

        <BaseInput
          v-model="editUserForm.password"
          type="password"
          label="Ganti Kata Sandi (Opsional)"
          placeholder="Biarkan kosong jika tidak ingin mengubah kata sandi"
          hint="Kosongkan jika hanya memperbarui data profil atau peran"
        />

        <div class="flex items-center gap-2 pt-2">
          <input
            id="edit-user-status"
            v-model="editUserForm.isActive"
            type="checkbox"
            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
          >
          <label
            for="edit-user-status"
            class="text-xs font-semibold text-slate-700 select-none cursor-pointer"
          >
            Akun aktif (dapat login ke dashboard)
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
          <BaseButton
            type="button"
            variant="outline"
            size="sm"
            @click="showEditUserModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="primary"
            size="sm"
            :loading="userSubmitting"
          >
            Simpan Perubahan
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- Modal Hapus Pengguna -->
    <ConfirmModal
      v-model:open="showDeleteUserModal"
      title="Hapus Akun Pengguna"
      :message="`Apakah Anda yakin ingin menghapus akun pengguna '${userToDelete?.fullName}' (${userToDelete?.username})? Tindakan ini tidak dapat dibatalkan.`"
      confirm-text="Ya, Hapus Pengguna"
      variant="danger"
      @confirm="handleDeleteUser"
    />
  </DashboardLayout>
</template>
