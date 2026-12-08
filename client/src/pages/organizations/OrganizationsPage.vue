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
import { organizationService } from '@/services/organization.service';
import {
  ORGANIZATION_TYPES,
  type OrganizationItem,
  type OrganizationType,
} from '@/types/organization.types';
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  Users,
  Layers,
} from 'lucide-vue-next';

const authStore = useAuthStore();
const notification = useNotificationStore();

const loading = ref(false);
const organizations = ref<OrganizationItem[]>([]);
const searchQuery = ref('');
const typeFilter = ref('');

// Modal Create/Edit
const showOrgModal = ref(false);
const isEditing = ref(false);
const editingOrgId = ref<string | null>(null);
const submitting = ref(false);

const form = ref<{
  code: string;
  name: string;
  type: OrganizationType;
  description: string;
  isActive: boolean;
}>({
  code: '',
  name: '',
  type: 'OPD',
  description: '',
  isActive: true,
});

// Delete modal
const showDeleteModal = ref(false);
const orgToDelete = ref<OrganizationItem | null>(null);
const deleting = ref(false);

const canCreate = computed(() => authStore.can('organizations', 'create'));

const filteredOrganizations = computed(() => {
  return organizations.value.filter((org) => {
    const matchesSearch =
      !searchQuery.value.trim() ||
      org.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      org.code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (org.description || '').toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchesType = !typeFilter.value || org.type === typeFilter.value;
    return matchesSearch && matchesType;
  });
});

function canEditOrg(org: OrganizationItem): boolean {
  return authStore.canAccessRecord('organizations', 'update', org, {
    orgSelfIdMatch: true,
  });
}

function canDeleteOrg(org: OrganizationItem): boolean {
  return authStore.canAccessRecord('organizations', 'delete', org, {
    orgSelfIdMatch: true,
  });
}

function getTypeBadgeVariant(type: string): BadgeVariant {
  if (type === 'OPD') return 'info';
  if (type === 'KECAMATAN') return 'neutral';
  if (type === 'DESA') return 'success';
  return 'warning';
}

function getTypeLabel(type: string): string {
  return ORGANIZATION_TYPES.find((t) => t.value === type)?.label || type;
}

async function loadOrganizations() {
  loading.value = true;
  try {
    organizations.value = await organizationService.getOrganizations();
  } catch (err: any) {
    notification.error(
      'Gagal Memuat Organisasi',
      err?.message || 'Tidak dapat memuat daftar master organisasi.',
    );
  } finally {
    loading.value = false;
  }
}

function openCreateModal() {
  isEditing.value = false;
  editingOrgId.value = null;
  form.value = {
    code: '',
    name: '',
    type: 'OPD',
    description: '',
    isActive: true,
  };
  showOrgModal.value = true;
}

function openEditModal(org: OrganizationItem) {
  isEditing.value = true;
  editingOrgId.value = org.id;
  form.value = {
    code: org.code,
    name: org.name,
    type: (org.type as OrganizationType) || 'OPD',
    description: org.description || '',
    isActive: org.isActive,
  };
  showOrgModal.value = true;
}

async function handleSave() {
  if (!form.value.code.trim() || !form.value.name.trim()) {
    notification.warning(
      'Data Belum Lengkap',
      'Kode dan Nama Organisasi wajib diisi.',
    );
    return;
  }

  submitting.value = true;
  try {
    if (isEditing.value && editingOrgId.value) {
      await organizationService.updateOrganization(editingOrgId.value, {
        code: form.value.code.trim(),
        name: form.value.name.trim(),
        type: form.value.type,
        description: form.value.description.trim(),
        isActive: form.value.isActive,
      });
      notification.success(
        'Organisasi Diperbarui',
        `Data organisasi '${form.value.name}' berhasil disimpan.`,
      );
    } else {
      await organizationService.createOrganization({
        code: form.value.code.trim(),
        name: form.value.name.trim(),
        type: form.value.type,
        description: form.value.description.trim() || undefined,
        isActive: form.value.isActive,
      });
      notification.success(
        'Organisasi Ditambahkan',
        `Organisasi '${form.value.name}' berhasil dibuat.`,
      );
    }
    showOrgModal.value = false;
    await loadOrganizations();
  } catch (err: any) {
    notification.error(
      'Gagal Menyimpan',
      err?.message || 'Terjadi kesalahan saat menyimpan organisasi.',
    );
  } finally {
    submitting.value = false;
  }
}

function promptDelete(org: OrganizationItem) {
  orgToDelete.value = org;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  if (!orgToDelete.value) return;
  deleting.value = true;
  try {
    await organizationService.deleteOrganization(orgToDelete.value.id);
    notification.success(
      'Organisasi Dihapus',
      `Organisasi '${orgToDelete.value.name}' telah dihapus.`,
    );
    showDeleteModal.value = false;
    orgToDelete.value = null;
    await loadOrganizations();
  } catch (err: any) {
    notification.error(
      'Gagal Menghapus',
      err?.message || 'Organisasi mungkin masih memiliki pengguna atau aplikasi terdaftar.',
    );
  } finally {
    deleting.value = false;
  }
}

onMounted(() => {
  loadOrganizations();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">
              Tata Kelola & Kepemilikan Data
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Master Organisasi & OPD
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Daftar OPD, Kecamatan, Desa, dan instansi mitra sebagai pemilik akun dan aplikasi API Gateway.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadOrganizations"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
          <BaseButton
            v-if="canCreate"
            variant="primary"
            size="sm"
            @click="openCreateModal"
          >
            <Plus class="w-4 h-4" />
            Tambah Organisasi
          </BaseButton>
        </div>
      </div>

      <!-- Filter Bar -->
      <BaseCard>
        <div class="flex flex-col sm:flex-row gap-3">
          <div class="relative flex-1">
            <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Cari kode atau nama organisasi / OPD..."
              class="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
          </div>
          <select
            v-model="typeFilter"
            class="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option value="">
              Semua Jenis Organisasi
            </option>
            <option
              v-for="t in ORGANIZATION_TYPES"
              :key="t.value"
              :value="t.value"
            >
              {{ t.label }}
            </option>
          </select>
        </div>
      </BaseCard>

      <!-- Table -->
      <BaseCard
        title="Daftar Master Organisasi"
        no-padding
      >
        <div
          v-if="loading && organizations.length === 0"
          class="p-10 text-center text-sm text-slate-500"
        >
          Memuat data organisasi...
        </div>

        <div
          v-else-if="filteredOrganizations.length === 0"
          class="p-10 text-center space-y-2"
        >
          <Building2 class="w-10 h-10 text-slate-300 mx-auto" />
          <p class="text-sm font-medium text-slate-700">
            Belum ada data organisasi ditemukan
          </p>
          <p class="text-xs text-slate-500">
            Tambahkan OPD, Kecamatan, Desa, atau mitra eksternal untuk mengelompokkan kepemilikan pengguna dan aplikasi.
          </p>
        </div>

        <div
          v-else
          class="overflow-x-auto"
        >
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-5 py-3">
                  Kode
                </th>
                <th class="px-5 py-3">
                  Nama Organisasi
                </th>
                <th class="px-5 py-3">
                  Jenis
                </th>
                <th class="px-5 py-3 text-center">
                  Pengguna
                </th>
                <th class="px-5 py-3 text-center">
                  Aplikasi
                </th>
                <th class="px-5 py-3">
                  Status
                </th>
                <th class="px-5 py-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr
                v-for="org in filteredOrganizations"
                :key="org.id"
                class="hover:bg-slate-50/80 transition-colors"
              >
                <td class="px-5 py-3.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                  {{ org.code }}
                </td>
                <td class="px-5 py-3.5">
                  <div class="font-semibold text-slate-900">
                    {{ org.name }}
                  </div>
                  <div
                    v-if="org.description"
                    class="text-xs text-slate-500 line-clamp-1 mt-0.5"
                  >
                    {{ org.description }}
                  </div>
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap">
                  <BaseBadge :variant="getTypeBadgeVariant(org.type)">
                    {{ getTypeLabel(org.type) }}
                  </BaseBadge>
                </td>
                <td class="px-5 py-3.5 text-center whitespace-nowrap">
                  <span class="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                    <Users class="w-3 h-3 text-slate-400" />
                    {{ org.userCount }}
                  </span>
                </td>
                <td class="px-5 py-3.5 text-center whitespace-nowrap">
                  <span class="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                    <Layers class="w-3 h-3 text-slate-400" />
                    {{ org.appCount }}
                  </span>
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap">
                  <BaseBadge
                    :variant="org.isActive ? 'success' : 'neutral'"
                    with-dot
                  >
                    {{ org.isActive ? 'Aktif' : 'Nonaktif' }}
                  </BaseBadge>
                </td>
                <td class="px-5 py-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1.5">
                    <BaseButton
                      v-if="canEditOrg(org)"
                      variant="outline"
                      size="sm"
                      @click="openEditModal(org)"
                    >
                      <Pencil class="w-3.5 h-3.5" />
                      Edit
                    </BaseButton>
                    <BaseButton
                      v-if="canDeleteOrg(org)"
                      variant="danger"
                      size="sm"
                      @click="promptDelete(org)"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </BaseButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCard>
    </div>

    <!-- Modal Create / Edit Organisasi -->
    <BaseModal
      :open="showOrgModal"
      :title="isEditing ? 'Edit Data Organisasi' : 'Tambah Organisasi / OPD Baru'"
      size="md"
      @close="showOrgModal = false"
    >
      <div class="space-y-4">
        <BaseInput
          v-model="form.code"
          label="Kode Organisasi *"
          placeholder="Contoh: DISKOMINFO, DPMD, DESA_LAPOA"
          hint="Otomatis diubah menjadi huruf kapital tanpa spasi."
        />

        <BaseInput
          v-model="form.name"
          label="Nama Lengkap Organisasi *"
          placeholder="Contoh: Dinas Pemberdayaan Masyarakat dan Desa"
        />

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">
            Jenis Organisasi
          </label>
          <select
            v-model="form.type"
            class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            <option
              v-for="t in ORGANIZATION_TYPES"
              :key="t.value"
              :value="t.value"
            >
              {{ t.label }}
            </option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">
            Keterangan (Opsional)
          </label>
          <textarea
            v-model="form.description"
            rows="3"
            placeholder="Keterangan singkat mengenai unit kerja atau instansi..."
            class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <label class="inline-flex items-center gap-2 cursor-pointer text-sm text-slate-700">
          <input
            v-model="form.isActive"
            type="checkbox"
            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          >
          <span>Organisasi aktif (dapat dipilih saat registrasi pengguna/aplikasi)</span>
        </label>
      </div>

      <template #footer>
        <div class="flex justify-end gap-2">
          <BaseButton
            variant="outline"
            @click="showOrgModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            :loading="submitting"
            @click="handleSave"
          >
            {{ isEditing ? 'Simpan Perubahan' : 'Simpan Organisasi' }}
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <!-- Confirm Delete -->
    <ConfirmModal
      v-model:open="showDeleteModal"
      title="Hapus Organisasi"
      :message="`Yakin ingin menghapus organisasi '${orgToDelete?.name}' (${orgToDelete?.code})? Organisasi yang masih memiliki pengguna atau aplikasi tidak dapat dihapus.`"
      confirm-text="Ya, Hapus"
      variant="danger"
      :loading="deleting"
      @confirm="confirmDelete"
    />
  </DashboardLayout>
</template>
