<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseBadge, { type BadgeVariant } from '@/components/common/BaseBadge.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import { useNotificationStore } from '@/stores/notification.store';
import { userService } from '@/services/user.service';
import {
  CLIENT_MENUS,
  type RoleItem,
  type CreateRolePayload,
  type UpdateRolePayload,
} from '@/types/user.types';
import {
  ShieldCheck,
  Shield,
  RefreshCw,
  KeyRound,
  Trash2,
  CheckCircle2,
  XCircle,
  Layers,
  CheckSquare,
  Square,
  Lock,
  Plus,
} from 'lucide-vue-next';

const notification = useNotificationStore();

// State
const loading = ref(false);
const roles = ref<RoleItem[]>([]);

// Modal Peran
const showRoleModal = ref(false);
const isEditingRole = ref(false);
const editingRoleId = ref<number | null>(null);
const roleSubmitting = ref(false);

const roleForm = ref<{
  name: string;
  description: string;
  selectedPermissionCodes: string[];
}>({
  name: '',
  description: '',
  selectedPermissionCodes: [],
});

// Modal Hapus Peran
const showDeleteRoleModal = ref(false);
const roleToDelete = ref<RoleItem | null>(null);

// Statistik Peran
const totalRolesCount = computed(() => roles.value.length);
const systemRolesCount = computed(
  () => roles.value.filter((r) => ['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(r.name)).length,
);
const customRolesCount = computed(
  () => roles.value.filter((r) => !['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(r.name)).length,
);

// Kelompok Kategori Menu
const menuCategories = computed(() => {
  const groups: Record<string, typeof CLIENT_MENUS> = {};
  for (const menu of CLIENT_MENUS) {
    if (!groups[menu.category]) {
      groups[menu.category] = [];
    }
    groups[menu.category].push(menu);
  }
  return groups;
});

// Load Data
async function loadRoles() {
  loading.value = true;
  try {
    const data = await userService.getRoles();
    roles.value = data;
  } catch (err: any) {
    notification.error('Gagal Memuat Peran', err.message || 'Terjadi kesalahan sistem.');
  } finally {
    loading.value = false;
  }
}

// Modal Handlers
function openCreateRoleModal() {
  isEditingRole.value = false;
  editingRoleId.value = null;
  roleForm.value = {
    name: '',
    description: '',
    selectedPermissionCodes: ['menu:dashboard'],
  };
  showRoleModal.value = true;
}

function openEditRolePermissionsModal(role: RoleItem) {
  isEditingRole.value = true;
  editingRoleId.value = role.id;
  roleForm.value = {
    name: role.name,
    description: role.description || '',
    selectedPermissionCodes: role.permissions.map((p) => p.code),
  };
  showRoleModal.value = true;
}

function selectAllMenuPermissions() {
  const allMenuCodes = CLIENT_MENUS.map((m) => m.permissionCode);
  const currentSet = new Set(roleForm.value.selectedPermissionCodes);
  for (const c of allMenuCodes) {
    currentSet.add(c);
  }
  roleForm.value.selectedPermissionCodes = Array.from(currentSet);
}

function deselectAllMenuPermissions() {
  const allMenuCodes = new Set(CLIENT_MENUS.map((m) => m.permissionCode));
  roleForm.value.selectedPermissionCodes = roleForm.value.selectedPermissionCodes.filter(
    (c) => !allMenuCodes.has(c),
  );
}

async function handleSaveRole() {
  if (!roleForm.value.name) {
    notification.warning('Nama Peran Diperlukan', 'Harap isi nama kode peran.');
    return;
  }

  roleSubmitting.value = true;
  try {
    if (isEditingRole.value && editingRoleId.value !== null) {
      const payload: UpdateRolePayload = {
        name: roleForm.value.name,
        description: roleForm.value.description,
        permissionCodes: roleForm.value.selectedPermissionCodes,
      };
      await userService.updateRole(editingRoleId.value, payload);
      notification.success(
        'Hak Akses Menu Diperbarui',
        `Pengaturan menu untuk peran ${roleForm.value.name} telah disimpan.`,
      );
    } else {
      const payload: CreateRolePayload = {
        name: roleForm.value.name,
        description: roleForm.value.description,
        permissionCodes: roleForm.value.selectedPermissionCodes,
      };
      await userService.createRole(payload);
      notification.success(
        'Peran Baru Berhasil Dibuat',
        `Peran ${roleForm.value.name} siap digunakan.`,
      );
    }

    showRoleModal.value = false;
    await loadRoles();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal menyimpan peran.';
    notification.error('Gagal Simpan Peran', Array.isArray(msg) ? msg.join(', ') : msg);
  } finally {
    roleSubmitting.value = false;
  }
}

function confirmDeleteRole(role: RoleItem) {
  roleToDelete.value = role;
  showDeleteRoleModal.value = true;
}

async function handleDeleteRole() {
  if (!roleToDelete.value) return;

  try {
    await userService.deleteRole(roleToDelete.value.id);
    notification.success('Peran Dihapus', `Peran ${roleToDelete.value.name} berhasil dihapus.`);
    showDeleteRoleModal.value = false;
    await loadRoles();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal menghapus peran.';
    notification.error('Gagal Hapus Peran', msg);
  }
}

// Helpers
function getRoleBadgeVariant(roleName: string): BadgeVariant {
  if (roleName === 'SUPER_ADMIN') return 'danger';
  if (roleName === 'ADMIN_OPD') return 'info';
  if (roleName === 'AUDITOR') return 'warning';
  return 'neutral';
}

onMounted(() => {
  loadRoles();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800">
              Tata Kelola Akses & Keamanan
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Peran & Hak Akses Menu Client
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Konfigurasi pembagian wewenang dan tentukan menu apa saja yang boleh diakses oleh setiap peran pada aplikasi client.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadRoles"
          >
            <RefreshCw class="w-4 h-4 mr-1.5" />
            Refresh
          </BaseButton>

          <BaseButton
            variant="primary"
            size="sm"
            @click="openCreateRoleModal"
          >
            <Plus class="w-4 h-4 mr-1.5" />
            Tambah Peran Baru
          </BaseButton>
        </div>
      </div>

      <!-- Quick Metrics Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <BaseCard class="border-l-4 border-l-blue-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Peran
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ totalRolesCount }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShieldCheck class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>

        <BaseCard class="border-l-4 border-l-purple-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Peran Sistem
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ systemRolesCount }}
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
                Peran Kustom
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ customRolesCount }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Layers class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>

        <BaseCard class="border-l-4 border-l-emerald-600">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Menu Terproteksi
              </p>
              <h3 class="text-2xl font-bold text-slate-900 mt-1">
                {{ CLIENT_MENUS.length }}
              </h3>
            </div>
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <KeyRound class="w-5 h-5" />
            </div>
          </div>
        </BaseCard>
      </div>

      <!-- Info Banner -->
      <div class="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-start gap-3">
        <ShieldCheck class="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div class="text-xs text-slate-700 leading-relaxed">
          <span class="font-bold text-blue-900">Arsitektur Otorisasi Menu Berbasis Peran:</span>
          Setiap peran menentukan menu apa saja di aplikasi client yang dapat dibuka oleh penggunanya. Menu yang tidak dicentang otomatis disembunyikan dari sidebar navigasi dan diproteksi oleh route navigation guard (halaman 403 Akses Ditolak).
        </div>
      </div>

      <!-- Role Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="role in roles"
          :key="role.id"
          class="bg-white rounded-xl border border-slate-200 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden"
        >
          <!-- Card Header -->
          <div class="p-4 border-b border-slate-100">
            <div class="flex items-center justify-between gap-2 mb-2">
              <BaseBadge
                :variant="getRoleBadgeVariant(role.name)"
                size="sm"
              >
                {{ role.name }}
              </BaseBadge>
              <span class="text-[11px] text-slate-400 font-medium">
                {{ role.userCount }} pengguna
              </span>
            </div>
            <h3 class="text-sm font-bold text-slate-900 truncate">
              {{ role.description || role.name }}
            </h3>
          </div>

          <!-- Card Body: Accessible Client Menus -->
          <div class="p-4 flex-1 space-y-3">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                Menu Yang Dapat Diakses
              </span>
              <span class="font-bold text-blue-600 text-[11px]">
                {{ role.name === 'SUPER_ADMIN' ? CLIENT_MENUS.length : role.permissions.filter((p) => p.code.startsWith('menu:')).length }} / {{ CLIENT_MENUS.length }} Menu
              </span>
            </div>

            <!-- List of Menus with Status Checkmark -->
            <div class="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              <div
                v-for="menu in CLIENT_MENUS"
                :key="menu.id"
                class="flex items-center justify-between text-xs px-2 py-1 rounded-md"
                :class="
                  role.name === 'SUPER_ADMIN' || role.permissions.some((p) => p.code === menu.permissionCode)
                    ? 'bg-emerald-50/60 text-emerald-900 border border-emerald-100'
                    : 'bg-slate-50 text-slate-400 line-through'
                "
              >
                <span class="truncate">{{ menu.name }}</span>
                <CheckCircle2
                  v-if="role.name === 'SUPER_ADMIN' || role.permissions.some((p) => p.code === menu.permissionCode)"
                  class="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-1.5"
                />
                <XCircle
                  v-else
                  class="w-3.5 h-3.5 text-slate-300 shrink-0 ml-1.5"
                />
              </div>
            </div>
          </div>

          <!-- Card Footer: Actions -->
          <div class="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
            <BaseButton
              variant="outline"
              size="sm"
              class="w-full justify-center"
              @click="openEditRolePermissionsModal(role)"
            >
              <KeyRound class="w-3.5 h-3.5 mr-1" />
              Atur Hak Akses Menu
            </BaseButton>

            <button
              v-if="!['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(role.name)"
              type="button"
              title="Hapus Peran Kustom"
              class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              @click="confirmDeleteRole(role)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- MODAL: ATUR HAK AKSES MENU PERAN / TAMBAH PERAN -->
    <!-- ========================================================= -->
    <BaseModal
      v-model:open="showRoleModal"
      :title="isEditingRole ? `Atur Hak Akses Menu: ${roleForm.name}` : 'Tambah Peran Baru'"
      subtitle="Pilih menu apa saja di aplikasi client yang dapat diakses oleh peran ini"
      size="lg"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleSaveRole"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <BaseInput
            v-model="roleForm.name"
            label="Nama Kode Peran"
            placeholder="cth: OPERATOR_DESA"
            hint="Format huruf besar tanpa spasi (gunakan underscore _)"
            :disabled="isEditingRole && ['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(roleForm.name)"
            required
          />
          <BaseInput
            v-model="roleForm.description"
            label="Deskripsi Tugas"
            placeholder="cth: Operator input data APBDes kecamatan"
          />
        </div>

        <!-- Warning info for SUPER_ADMIN -->
        <div
          v-if="roleForm.name === 'SUPER_ADMIN'"
          class="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-800"
        >
          <Lock class="w-4 h-4 shrink-0 text-amber-600" />
          <span>Peran <strong>SUPER_ADMIN</strong> memiliki akses bawaan penuh ke seluruh fitur dan menu gateway tanpa pembatasan.</span>
        </div>

        <!-- Section Checkboxes: Akses Menu Client -->
        <div class="space-y-3 pt-2">
          <div class="flex items-center justify-between border-b border-slate-200 pb-2">
            <div>
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-800">
                Pilih Menu Client Yang Diizinkan:
              </h4>
              <p class="text-[11px] text-slate-500">
                Centang menu apa saja yang muncul di sidebar dan dapat dibuka oleh pemegang peran ini.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                @click="selectAllMenuPermissions"
              >
                <CheckSquare class="w-3.5 h-3.5" />
                Pilih Semua
              </button>
              <span class="text-slate-300">|</span>
              <button
                type="button"
                class="text-[11px] font-semibold text-slate-500 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
                @click="deselectAllMenuPermissions"
              >
                <Square class="w-3.5 h-3.5" />
                Batal Semua
              </button>
            </div>
          </div>

          <!-- Groups of Menus -->
          <div class="space-y-4 max-h-72 overflow-y-auto pr-1">
            <div
              v-for="(items, category) in menuCategories"
              :key="category"
              class="space-y-1.5"
            >
              <h5 class="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {{ category }}
              </h5>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label
                  v-for="menu in items"
                  :key="menu.id"
                  class="flex items-start gap-2.5 p-2.5 rounded-lg border transition-all cursor-pointer select-none"
                  :class="
                    roleForm.selectedPermissionCodes.includes(menu.permissionCode)
                      ? 'bg-blue-50/70 border-blue-300 text-blue-900 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  "
                >
                  <input
                    v-model="roleForm.selectedPermissionCodes"
                    type="checkbox"
                    :value="menu.permissionCode"
                    class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4 mt-0.5"
                  >
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold">
                      {{ menu.name }}
                    </div>
                    <div class="text-[10px] text-slate-500 line-clamp-2 mt-0.5">
                      {{ menu.description }}
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
          <BaseButton
            type="button"
            variant="outline"
            size="sm"
            @click="showRoleModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="primary"
            size="sm"
            :loading="roleSubmitting"
          >
            Simpan Hak Akses Menu
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- Modal Hapus Peran -->
    <ConfirmModal
      v-model:open="showDeleteRoleModal"
      title="Hapus Peran Kustom"
      :message="`Apakah Anda yakin ingin menghapus peran '${roleToDelete?.name}'? Peran ini akan dihapus dari sistem.`"
      confirm-text="Ya, Hapus Peran"
      variant="danger"
      @confirm="handleDeleteRole"
    />
  </DashboardLayout>
</template>
