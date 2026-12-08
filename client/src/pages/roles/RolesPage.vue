<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseBadge, { type BadgeVariant } from '@/components/common/BaseBadge.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import { userService } from '@/services/user.service';
import {
  BINARY_SCOPE_OPTIONS,
  DATA_SCOPE_OPTIONS,
  NON_CRUD_MENUS,
  PERMISSION_MATRIX_MODULES,
  type CreateRolePayload,
  type DataScope,
  type PermissionMatrixModuleDef,
  type RoleItem,
  type UpdateRolePayload,
} from '@/types/user.types';
import {
  ShieldCheck,
  Shield,
  RefreshCw,
  KeyRound,
  Trash2,
  Lock,
  Plus,
  Users,
  SlidersHorizontal,
} from 'lucide-vue-next';

const authStore = useAuthStore();
const notification = useNotificationStore();

// State
const loading = ref(false);
const roles = ref<RoleItem[]>([]);

// Modal Peran
const showRoleModal = ref(false);
const isEditingRole = ref(false);
const editingRoleId = ref<number | null>(null);
const roleSubmitting = ref(false);

interface ModuleMatrixState {
  read: DataScope;
  createBool: boolean;
  createScope: DataScope;
  update: DataScope;
  delete: DataScope;
  extras: Record<string, DataScope | boolean>;
}

const roleForm = ref<{
  name: string;
  description: string;
  matrix: Record<string, ModuleMatrixState>;
  nonCrudMenus: string[];
  preservedOtherCodes: string[];
}>({
  name: '',
  description: '',
  matrix: {},
  nonCrudMenus: ['menu:dashboard'],
  preservedOtherCodes: [],
});

// Modal Hapus Peran
const showDeleteRoleModal = ref(false);
const roleToDelete = ref<RoleItem | null>(null);
const deletingRole = ref(false);

const canCreateRole = computed(() => authStore.can('roles', 'create'));
const canUpdateRole = computed(() => authStore.can('roles', 'update'));
const canDeleteRole = computed(() => authStore.can('roles', 'delete'));

const totalRolesCount = computed(() => roles.value.length);
const systemRolesCount = computed(
  () => roles.value.filter((r) => ['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(r.name)).length,
);
const customRolesCount = computed(
  () => roles.value.filter((r) => !['SUPER_ADMIN', 'ADMIN_OPD', 'AUDITOR'].includes(r.name)).length,
);

// Daftar semua prefix permission yang dikelola oleh Matriks
const MANAGED_MODULES = new Set(PERMISSION_MATRIX_MODULES.map((m) => m.module));
const MANAGED_MENU_CODES = new Set([
  ...PERMISSION_MATRIX_MODULES.map((m) => m.menuPermission),
  ...NON_CRUD_MENUS.map((m) => m.permissionCode),
]);

function isManagedCode(code: string): boolean {
  if (MANAGED_MENU_CODES.has(code)) return true;
  const mod = code.split(':')[0];
  return MANAGED_MODULES.has(mod);
}

function createEmptyMatrix(): Record<string, ModuleMatrixState> {
  const m: Record<string, ModuleMatrixState> = {};
  for (const def of PERMISSION_MATRIX_MODULES) {
    const extras: Record<string, DataScope | boolean> = {};
    for (const ex of def.extraActions || []) {
      extras[ex.action] = ex.kind === 'boolean' ? false : 'none';
    }
    m[def.module] = {
      read: 'none',
      createBool: false,
      createScope: 'none',
      update: 'none',
      delete: 'none',
      extras,
    };
  }
  return m;
}

function extractScopeFromCodes(codes: string[], module: string, action: string): DataScope {
  if (codes.includes(`${module}:${action}:all`)) return 'all';
  if (codes.includes(`${module}:${action}:org`)) return 'org';
  if (codes.includes(`${module}:${action}:own`)) return 'own';
  return 'none';
}

function parseCodesToForm(codes: string[]) {
  const matrix = createEmptyMatrix();

  for (const def of PERMISSION_MATRIX_MODULES) {
    const st = matrix[def.module];
    st.read = extractScopeFromCodes(codes, def.module, 'read');
    if (def.hasCreate) {
      if (def.createKind === 'scoped4') {
        st.createScope = extractScopeFromCodes(codes, def.module, 'create');
      } else {
        st.createBool = codes.includes(`${def.module}:create`);
      }
    }
    if (def.updateKind !== 'none') {
      st.update = extractScopeFromCodes(codes, def.module, 'update');
    }
    if (def.deleteKind !== 'none') {
      st.delete = extractScopeFromCodes(codes, def.module, 'delete');
    }
    for (const ex of def.extraActions || []) {
      if (ex.kind === 'boolean') {
        st.extras[ex.action] = codes.includes(`${def.module}:${ex.action}`);
      } else {
        st.extras[ex.action] = extractScopeFromCodes(codes, def.module, ex.action);
      }
    }
  }

  const nonCrudMenus = NON_CRUD_MENUS.map((m) => m.permissionCode).filter((c) =>
    codes.includes(c),
  );
  const preservedOtherCodes = codes.filter((c) => !isManagedCode(c));

  return { matrix, nonCrudMenus, preservedOtherCodes };
}

function serializeFormToCodes(): string[] {
  const codes = new Set<string>([
    ...roleForm.value.preservedOtherCodes,
    ...roleForm.value.nonCrudMenus,
  ]);

  for (const def of PERMISSION_MATRIX_MODULES) {
    const st = roleForm.value.matrix[def.module];
    if (!st) continue;

    if (st.read !== 'none') {
      codes.add(`${def.module}:read:${st.read}`);
      codes.add(def.menuPermission);
    }

    if (def.hasCreate) {
      if (def.createKind === 'scoped4') {
        if (st.createScope !== 'none') {
          codes.add(`${def.module}:create:${st.createScope}`);
        }
      } else if (st.createBool) {
        codes.add(`${def.module}:create`);
      }
    }

    if (def.updateKind !== 'none' && st.update !== 'none') {
      codes.add(`${def.module}:update:${st.update}`);
    }

    if (def.deleteKind !== 'none' && st.delete !== 'none') {
      codes.add(`${def.module}:delete:${st.delete}`);
    }

    for (const ex of def.extraActions || []) {
      const val = st.extras[ex.action];
      if (ex.kind === 'boolean') {
        if (val === true) codes.add(`${def.module}:${ex.action}`);
      } else if (typeof val === 'string' && val !== 'none') {
        codes.add(`${def.module}:${ex.action}:${val}`);
      }
    }
  }

  return Array.from(codes);
}

// Preset cepat untuk membantu admin
function applyPreset(preset: 'all' | 'org' | 'own' | 'clear') {
  const matrix = createEmptyMatrix();

  if (preset === 'clear') {
    roleForm.value.matrix = matrix;
    roleForm.value.nonCrudMenus = ['menu:dashboard'];
    return;
  }

  if (preset === 'all') {
    for (const def of PERMISSION_MATRIX_MODULES) {
      const st = matrix[def.module];
      st.read = 'all';
      if (def.hasCreate) {
        if (def.createKind === 'scoped4') st.createScope = 'all';
        else st.createBool = true;
      }
      if (def.updateKind !== 'none') st.update = 'all';
      if (def.deleteKind !== 'none') st.delete = 'all';
      for (const ex of def.extraActions || []) {
        st.extras[ex.action] = ex.kind === 'boolean' ? true : 'all';
      }
    }
    roleForm.value.matrix = matrix;
    roleForm.value.nonCrudMenus = NON_CRUD_MENUS.map((m) => m.permissionCode);
    return;
  }

  // Preset 'org' atau 'own'
  const targetScope: DataScope = preset;
  for (const def of PERMISSION_MATRIX_MODULES) {
    if (def.module === 'roles') continue; // Roles tetap nonaktif pada preset operator/staf
    const st = matrix[def.module];
    if (def.module === 'organizations') {
      st.read = targetScope;
      continue;
    }
    if (def.module === 'users') {
      st.read = targetScope === 'org' ? 'org' : 'own';
      continue;
    }
    st.read = targetScope;
    if (def.hasCreate) {
      if (def.createKind === 'scoped4') st.createScope = targetScope;
      else st.createBool = true;
    }
    if (def.updateKind !== 'none') st.update = targetScope;
    if (def.deleteKind !== 'none') st.delete = targetScope;
    for (const ex of def.extraActions || []) {
      if (ex.action === 'approve') st.extras[ex.action] = false;
      else st.extras[ex.action] = ex.kind === 'boolean' ? false : targetScope;
    }
  }
  roleForm.value.matrix = matrix;
  roleForm.value.nonCrudMenus = ['menu:dashboard', 'menu:siskeudes', 'menu:monitoring'];
}

function getScopeSelectClass(scope: DataScope): string {
  switch (scope) {
    case 'all':
      return 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold';
    case 'org':
      return 'bg-blue-50 border-blue-300 text-blue-800 font-semibold';
    case 'own':
      return 'bg-amber-50 border-amber-300 text-amber-800 font-semibold';
    default:
      return 'bg-slate-50 border-slate-200 text-slate-400';
  }
}

function formatScopeShort(scope: DataScope): string {
  if (scope === 'all') return 'Semua';
  if (scope === 'org') return 'OPD';
  if (scope === 'own') return 'Sendiri';
  return '-';
}

function getRoleModuleSummary(role: RoleItem, def: PermissionMatrixModuleDef): string[] {
  const codes = role.permissions.map((p) => p.code);
  const badges: string[] = [];

  const rScope = extractScopeFromCodes(codes, def.module, 'read');
  if (rScope !== 'none') badges.push(`Lihat: ${formatScopeShort(rScope)}`);

  if (def.hasCreate) {
    if (def.createKind === 'scoped4') {
      const cScope = extractScopeFromCodes(codes, def.module, 'create');
      if (cScope !== 'none') badges.push(`Input: ${formatScopeShort(cScope)}`);
    } else if (codes.includes(`${def.module}:create`)) {
      badges.push('Input');
    }
  }

  if (def.updateKind !== 'none') {
    const uScope = extractScopeFromCodes(codes, def.module, 'update');
    if (uScope !== 'none') badges.push(`Edit: ${formatScopeShort(uScope)}`);
  }

  if (def.deleteKind !== 'none') {
    const dScope = extractScopeFromCodes(codes, def.module, 'delete');
    if (dScope !== 'none') badges.push(`Hapus: ${formatScopeShort(dScope)}`);
  }

  for (const ex of def.extraActions || []) {
    if (ex.kind === 'boolean') {
      if (codes.includes(`${def.module}:${ex.action}`)) badges.push(ex.label);
    } else {
      const exScope = extractScopeFromCodes(codes, def.module, ex.action);
      if (exScope !== 'none') badges.push(`${ex.label}: ${formatScopeShort(exScope)}`);
    }
  }

  return badges;
}

function getRoleNonCrudMenus(role: RoleItem): string[] {
  const codes = new Set(role.permissions.map((p) => p.code));
  return NON_CRUD_MENUS.filter((m) => codes.has(m.permissionCode)).map((m) => m.name);
}

function getRoleBadgeVariant(roleName: string): BadgeVariant {
  if (roleName === 'SUPER_ADMIN') return 'danger';
  if (roleName === 'ADMIN_OPD') return 'info';
  if (roleName === 'AUDITOR') return 'warning';
  return 'neutral';
}

async function loadRoles() {
  loading.value = true;
  try {
    roles.value = await userService.getRoles();
  } catch (err: any) {
    notification.error('Gagal Memuat Peran', err.message || 'Terjadi kesalahan sistem.');
  } finally {
    loading.value = false;
  }
}

function openCreateRoleModal() {
  isEditingRole.value = false;
  editingRoleId.value = null;
  roleForm.value = {
    name: '',
    description: '',
    matrix: createEmptyMatrix(),
    nonCrudMenus: ['menu:dashboard'],
    preservedOtherCodes: [],
  };
  showRoleModal.value = true;
}

function openEditRolePermissionsModal(role: RoleItem) {
  isEditingRole.value = true;
  editingRoleId.value = role.id;
  const parsed = parseCodesToForm(role.permissions.map((p) => p.code));
  roleForm.value = {
    name: role.name,
    description: role.description || '',
    matrix: parsed.matrix,
    nonCrudMenus: parsed.nonCrudMenus,
    preservedOtherCodes: parsed.preservedOtherCodes,
  };
  showRoleModal.value = true;
}

async function handleSaveRole() {
  if (!roleForm.value.name.trim()) {
    notification.warning('Nama Peran Diperlukan', 'Harap isi nama kode peran.');
    return;
  }

  const permissionCodes = serializeFormToCodes();
  roleSubmitting.value = true;
  try {
    if (isEditingRole.value && editingRoleId.value !== null) {
      const payload: UpdateRolePayload = {
        name: roleForm.value.name,
        description: roleForm.value.description,
        permissionCodes,
      };
      await userService.updateRole(editingRoleId.value, payload);
      notification.success(
        'Matriks Hak Akses Diperbarui',
        `Pengaturan peran ${roleForm.value.name} (${permissionCodes.length} izin) telah disimpan.`,
      );
    } else {
      const payload: CreateRolePayload = {
        name: roleForm.value.name,
        description: roleForm.value.description,
        permissionCodes,
      };
      await userService.createRole(payload);
      notification.success(
        'Peran Baru Berhasil Dibuat',
        `Peran ${roleForm.value.name} siap ditetapkan ke pengguna.`,
      );
    }
    showRoleModal.value = false;
    await loadRoles();
  } catch (err: any) {
    notification.error(
      'Gagal Menyimpan Peran',
      err?.message || 'Terjadi kesalahan saat menyimpan hak akses.',
    );
  } finally {
    roleSubmitting.value = false;
  }
}

function promptDeleteRole(role: RoleItem) {
  roleToDelete.value = role;
  showDeleteRoleModal.value = true;
}

async function confirmDeleteRole() {
  if (!roleToDelete.value) return;
  deletingRole.value = true;
  try {
    await userService.deleteRole(roleToDelete.value.id);
    notification.success(
      'Peran Dihapus',
      `Peran ${roleToDelete.value.name} telah dihapus.`,
    );
    showDeleteRoleModal.value = false;
    roleToDelete.value = null;
    await loadRoles();
  } catch (err: any) {
    notification.error(
      'Gagal Menghapus Peran',
      err?.message || 'Peran mungkin masih digunakan oleh pengguna.',
    );
  } finally {
    deletingRole.value = false;
  }
}

onMounted(() => {
  loadRoles();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700">
              Granular RBAC 4-Scope
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Peran & Matriks Hak Akses
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Atur secara rinci izin Lihat, Input, Edit, dan Hapus per modul dengan 4 tingkat cakupan data: Tidak, Milik Sendiri, Satu Organisasi (OPD), atau Semua Data.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadRoles"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
          <BaseButton
            v-if="canCreateRole"
            variant="primary"
            size="sm"
            @click="openCreateRoleModal"
          >
            <Plus class="w-4 h-4" />
            Tambah Peran Baru
          </BaseButton>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <BaseCard>
          <div class="flex items-center gap-3">
            <div class="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Shield class="w-5 h-5" />
            </div>
            <div>
              <p class="text-xs font-medium text-slate-500">
                Total Peran
              </p>
              <p class="text-xl font-bold text-slate-900">
                {{ totalRolesCount }}
              </p>
            </div>
          </div>
        </BaseCard>

        <BaseCard>
          <div class="flex items-center gap-3">
            <div class="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
              <ShieldCheck class="w-5 h-5" />
            </div>
            <div>
              <p class="text-xs font-medium text-slate-500">
                Peran Dasar Sistem
              </p>
              <p class="text-xl font-bold text-slate-900">
                {{ systemRolesCount }}
              </p>
            </div>
          </div>
        </BaseCard>

        <BaseCard>
          <div class="flex items-center gap-3">
            <div class="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <SlidersHorizontal class="w-5 h-5" />
            </div>
            <div>
              <p class="text-xs font-medium text-slate-500">
                Peran Kustom
              </p>
              <p class="text-xl font-bold text-slate-900">
                {{ customRolesCount }}
              </p>
            </div>
          </div>
        </BaseCard>
      </div>

      <!-- Daftar Peran -->
      <div
        v-if="loading && roles.length === 0"
        class="p-10 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200"
      >
        Memuat daftar peran dan matriks hak akses...
      </div>

      <div
        v-else
        class="grid grid-cols-1 gap-5"
      >
        <BaseCard
          v-for="role in roles"
          :key="role.id"
        >
          <div class="space-y-4">
            <!-- Top Row -->
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-100">
              <div class="space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <BaseBadge :variant="getRoleBadgeVariant(role.name)">
                    {{ role.name }}
                  </BaseBadge>
                  <span
                    v-if="role.name === 'SUPER_ADMIN'"
                    class="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200"
                  >
                    <Lock class="w-3 h-3" />
                    Akses Penuh Sistem
                  </span>
                  <span class="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Users class="w-3.5 h-3.5" />
                    {{ role.userCount }} Pengguna
                  </span>
                </div>
                <p class="text-xs text-slate-500">
                  {{ role.description || 'Tidak ada deskripsi peran.' }}
                </p>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <BaseButton
                  v-if="canUpdateRole"
                  variant="outline"
                  size="sm"
                  @click="openEditRolePermissionsModal(role)"
                >
                  <KeyRound class="w-3.5 h-3.5" />
                  Atur Matriks Hak Akses
                </BaseButton>
                <BaseButton
                  v-if="canDeleteRole && role.name !== 'SUPER_ADMIN'"
                  variant="danger"
                  size="sm"
                  :disabled="role.userCount > 0"
                  :title="role.userCount > 0 ? 'Pindahkan pengguna sebelum menghapus peran' : 'Hapus peran'"
                  @click="promptDeleteRole(role)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </BaseButton>
              </div>
            </div>

            <!-- Ringkasan Matriks per Modul -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <div
                v-for="mod in PERMISSION_MATRIX_MODULES"
                :key="mod.module"
                class="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200/80"
              >
                <div class="text-xs font-semibold text-slate-800 mb-1.5">
                  {{ mod.label }}
                </div>
                <div
                  v-if="role.name === 'SUPER_ADMIN'"
                  class="text-[11px] font-medium text-emerald-700"
                >
                  Semua Aksi (Semua Data)
                </div>
                <div
                  v-else-if="getRoleModuleSummary(role, mod).length > 0"
                  class="flex flex-wrap gap-1"
                >
                  <span
                    v-for="badge in getRoleModuleSummary(role, mod)"
                    :key="badge"
                    class="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white border border-slate-200 text-slate-700"
                  >
                    {{ badge }}
                  </span>
                </div>
                <div
                  v-else
                  class="text-[11px] italic text-slate-400"
                >
                  Tidak ada akses
                </div>
              </div>
            </div>

            <!-- Ringkasan Menu Non-CRUD -->
            <div class="flex items-center flex-wrap gap-1.5 pt-1 text-xs">
              <span class="text-slate-500 font-medium mr-1">Menu Tambahan:</span>
              <template v-if="role.name === 'SUPER_ADMIN'">
                <span
                  v-for="m in NON_CRUD_MENUS"
                  :key="m.id"
                  class="px-2 py-0.5 rounded-full text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  {{ m.name }}
                </span>
              </template>
              <template v-else-if="getRoleNonCrudMenus(role).length > 0">
                <span
                  v-for="name in getRoleNonCrudMenus(role)"
                  :key="name"
                  class="px-2 py-0.5 rounded-full text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  {{ name }}
                </span>
              </template>
              <span
                v-else
                class="text-slate-400 italic"
              >Tidak ada</span>
            </div>
          </div>
        </BaseCard>
      </div>
    </div>

    <!-- Modal Buat / Edit Peran & Matriks Hak Akses -->
    <BaseModal
      :open="showRoleModal"
      :title="isEditingRole ? `Atur Matriks Hak Akses: ${roleForm.name}` : 'Buat Peran & Matriks Hak Akses Baru'"
      size="xl"
      @close="showRoleModal = false"
    >
      <div class="space-y-5">
        <!-- Info Dasar Peran -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <BaseInput
            v-model="roleForm.name"
            label="Nama Kode Peran *"
            placeholder="Contoh: OPERATOR_OPD, VERIFIKATOR_DPMD"
            :disabled="isEditingRole && roleForm.name === 'SUPER_ADMIN'"
            hint="Otomatis diubah ke HURUF_KAPITAL."
          />
          <BaseInput
            v-model="roleForm.description"
            label="Deskripsi Peran"
            placeholder="Jelaskan tugas dan cakupan wewenang peran ini"
          />
        </div>

        <!-- Preset Cepat -->
        <div
          v-if="roleForm.name !== 'SUPER_ADMIN'"
          class="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
        >
          <span class="text-xs font-semibold text-slate-600 mr-1">Preset Cepat:</span>
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
            @click="applyPreset('all')"
          >
            Semua Data (Admin Penuh)
          </button>
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
            @click="applyPreset('org')"
          >
            Satu Organisasi (Operator OPD)
          </button>
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 cursor-pointer"
            @click="applyPreset('own')"
          >
            Milik Sendiri (Staf)
          </button>
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer ml-auto"
            @click="applyPreset('clear')"
          >
            Reset / Kosongkan
          </button>
        </div>

        <!-- Tabel Matriks CRUD 4-Scope -->
        <div class="border border-slate-200 rounded-xl overflow-hidden">
          <div class="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">
              Matriks Hak Akses Modul CRUD (Lihat, Input, Edit, Hapus & Aksi Khusus)
            </h3>
            <span class="text-[11px] text-slate-500">
              Edit & Hapus diatur terpisah dari Lihat Data
            </span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th class="px-3.5 py-2.5 min-w-[175px]">
                    Modul
                  </th>
                  <th class="px-2.5 py-2.5 min-w-[130px]">
                    Lihat Data
                  </th>
                  <th class="px-2.5 py-2.5 min-w-[110px]">
                    Input
                  </th>
                  <th class="px-2.5 py-2.5 min-w-[130px]">
                    Edit Data
                  </th>
                  <th class="px-2.5 py-2.5 min-w-[130px]">
                    Hapus Data
                  </th>
                  <th class="px-3 py-2.5 min-w-[190px]">
                    Aksi Khusus
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr
                  v-for="mod in PERMISSION_MATRIX_MODULES"
                  :key="mod.module"
                  class="hover:bg-slate-50/50 align-top"
                >
                  <!-- Nama Modul -->
                  <td class="px-3.5 py-3">
                    <div class="font-semibold text-slate-900">
                      {{ mod.label }}
                    </div>
                    <div class="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {{ mod.description }}
                    </div>
                  </td>

                  <!-- Lihat Data (Read) -->
                  <td class="px-2.5 py-3">
                    <select
                      v-if="roleForm.matrix[mod.module]"
                      v-model="roleForm.matrix[mod.module].read"
                      :disabled="roleForm.name === 'SUPER_ADMIN'"
                      :class="[
                        'w-full px-2 py-1.5 rounded-md border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                        getScopeSelectClass(roleForm.matrix[mod.module].read),
                      ]"
                    >
                      <option
                        v-for="opt in (mod.readKind === 'scopedAllOnly' ? BINARY_SCOPE_OPTIONS : DATA_SCOPE_OPTIONS)"
                        :key="opt.value"
                        :value="opt.value"
                      >
                        {{ opt.shortLabel }}
                      </option>
                    </select>
                  </td>

                  <!-- Input (Create) -->
                  <td class="px-2.5 py-3">
                    <template v-if="mod.hasCreate && roleForm.matrix[mod.module]">
                      <select
                        v-if="mod.createKind === 'scoped4'"
                        v-model="roleForm.matrix[mod.module].createScope"
                        :disabled="roleForm.name === 'SUPER_ADMIN'"
                        :class="[
                          'w-full px-2 py-1.5 rounded-md border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                          getScopeSelectClass(roleForm.matrix[mod.module].createScope),
                        ]"
                      >
                        <option
                          v-for="opt in DATA_SCOPE_OPTIONS"
                          :key="opt.value"
                          :value="opt.value"
                        >
                          {{ opt.shortLabel }}
                        </option>
                      </select>
                      <label
                        v-else
                        class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer select-none"
                        :class="
                          roleForm.matrix[mod.module].createBool
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        "
                      >
                        <input
                          v-model="roleForm.matrix[mod.module].createBool"
                          type="checkbox"
                          :disabled="roleForm.name === 'SUPER_ADMIN'"
                          class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        >
                        <span>{{ roleForm.matrix[mod.module].createBool ? 'Boleh' : 'Tidak' }}</span>
                      </label>
                    </template>
                    <span
                      v-else
                      class="text-slate-300"
                    >—</span>
                  </td>

                  <!-- Edit Data (Update) -->
                  <td class="px-2.5 py-3">
                    <select
                      v-if="mod.updateKind !== 'none' && roleForm.matrix[mod.module]"
                      v-model="roleForm.matrix[mod.module].update"
                      :disabled="roleForm.name === 'SUPER_ADMIN'"
                      :class="[
                        'w-full px-2 py-1.5 rounded-md border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                        getScopeSelectClass(roleForm.matrix[mod.module].update),
                      ]"
                    >
                      <option
                        v-for="opt in (mod.updateKind === 'scopedAllOnly' ? BINARY_SCOPE_OPTIONS : DATA_SCOPE_OPTIONS)"
                        :key="opt.value"
                        :value="opt.value"
                      >
                        {{ opt.shortLabel }}
                      </option>
                    </select>
                    <span
                      v-else
                      class="text-slate-300"
                    >—</span>
                  </td>

                  <!-- Hapus Data (Delete) -->
                  <td class="px-2.5 py-3">
                    <select
                      v-if="mod.deleteKind !== 'none' && roleForm.matrix[mod.module]"
                      v-model="roleForm.matrix[mod.module].delete"
                      :disabled="roleForm.name === 'SUPER_ADMIN'"
                      :class="[
                        'w-full px-2 py-1.5 rounded-md border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                        getScopeSelectClass(roleForm.matrix[mod.module].delete),
                      ]"
                    >
                      <option
                        v-for="opt in (mod.deleteKind === 'scopedAllOnly' ? BINARY_SCOPE_OPTIONS : DATA_SCOPE_OPTIONS)"
                        :key="opt.value"
                        :value="opt.value"
                      >
                        {{ opt.shortLabel }}
                      </option>
                    </select>
                    <span
                      v-else
                      class="text-slate-300"
                    >—</span>
                  </td>

                  <!-- Aksi Khusus -->
                  <td class="px-3 py-3">
                    <div
                      v-if="mod.extraActions && mod.extraActions.length > 0 && roleForm.matrix[mod.module]"
                      class="space-y-2"
                    >
                      <div
                        v-for="ex in mod.extraActions"
                        :key="ex.action"
                        class="flex items-center justify-between gap-2"
                      >
                        <span class="text-[11px] text-slate-600 whitespace-nowrap">{{ ex.label }}</span>
                        <label
                          v-if="ex.kind === 'boolean'"
                          class="inline-flex items-center gap-1 cursor-pointer"
                        >
                          <input
                            v-model="roleForm.matrix[mod.module].extras[ex.action]"
                            type="checkbox"
                            :disabled="roleForm.name === 'SUPER_ADMIN'"
                            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          >
                        </label>
                        <select
                          v-else
                          v-model="roleForm.matrix[mod.module].extras[ex.action]"
                          :disabled="roleForm.name === 'SUPER_ADMIN'"
                          :class="[
                            'px-1.5 py-1 rounded border text-[11px] focus:outline-none',
                            getScopeSelectClass((roleForm.matrix[mod.module].extras[ex.action] as DataScope) || 'none'),
                          ]"
                        >
                          <option
                            v-for="opt in DATA_SCOPE_OPTIONS"
                            :key="opt.value"
                            :value="opt.value"
                          >
                            {{ opt.shortLabel }}
                          </option>
                        </select>
                      </div>
                    </div>
                    <span
                      v-else
                      class="text-slate-300"
                    >—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Menu Tambahan Non-CRUD -->
        <div class="border border-slate-200 rounded-xl overflow-hidden">
          <div class="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700">
              Akses Menu Lainnya (Non-CRUD / Eksplorasi & Monitoring)
            </h3>
          </div>
          <div class="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 bg-white">
            <label
              v-for="menu in NON_CRUD_MENUS"
              :key="menu.id"
              class="flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors"
              :class="
                roleForm.nonCrudMenus.includes(menu.permissionCode)
                  ? 'bg-indigo-50/70 border-indigo-300'
                  : 'bg-slate-50/60 border-slate-200 hover:bg-slate-50'
              "
            >
              <input
                v-model="roleForm.nonCrudMenus"
                type="checkbox"
                :value="menu.permissionCode"
                :disabled="roleForm.name === 'SUPER_ADMIN'"
                class="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              >
              <div>
                <div class="text-xs font-semibold text-slate-800">
                  {{ menu.name }}
                </div>
                <div class="text-[11px] text-slate-500 leading-snug">
                  {{ menu.description }}
                </div>
              </div>
            </label>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end gap-2">
          <BaseButton
            variant="outline"
            @click="showRoleModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            :loading="roleSubmitting"
            :disabled="roleForm.name === 'SUPER_ADMIN'"
            @click="handleSaveRole"
          >
            {{ isEditingRole ? 'Simpan Matriks Hak Akses' : 'Buat Peran' }}
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <!-- Confirm Delete Role -->
    <ConfirmModal
      v-model:open="showDeleteRoleModal"
      title="Hapus Peran Kustom"
      :message="`Yakin ingin menghapus peran '${roleToDelete?.name}'?`"
      confirm-text="Ya, Hapus"
      variant="danger"
      :loading="deletingRole"
      @confirm="confirmDeleteRole"
    />
  </DashboardLayout>
</template>
