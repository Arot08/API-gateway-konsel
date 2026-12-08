<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseSelect, { type SelectOption } from '@/components/common/BaseSelect.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import VillageSelector from '@/components/applications/VillageSelector.vue';
import applicationsService from '@/services/applications.service';
import siskeudesService from '@/services/siskeudes.service';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import type { ClientApplication } from '@/types/application.types';
import {
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const notification = useNotificationStore();

const canCreateWhitelist = computed(() => authStore.can('whitelist', 'create'));
const canManageVillages = computed(
  () => authStore.can('whitelist', 'update') || authStore.can('whitelist', 'create'),
);

function canEditWhitelistItem(item: Record<string, any>): boolean {
  return authStore.canAccessRecord('whitelist', 'update', item);
}

function canDeleteWhitelistItem(item: Record<string, any>): boolean {
  return authStore.canAccessRecord('whitelist', 'delete', item);
}

const activeTab = ref<'ip' | 'desa'>('ip');
const applications = ref<ClientApplication[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const searchQuery = ref('');

// Master wilayah: pemetaan kode desa -> nama desa & kecamatan
const desaInfoMap = ref<Record<string, { namaDesa: string; namaKecamatan: string }>>({});

function normVillageCode(code: string): string {
  const t = (code || '').trim();
  return t.endsWith('.') ? t.slice(0, -1) : t;
}

function cleanWilayahName(name?: string): string {
  return (name || '')
    .replace(/^PEMERINTAH DESA\s+/i, '')
    .replace(/^KECAMATAN\s+/i, '');
}

function getDesaInfo(kdDesa: string) {
  return desaInfoMap.value[normVillageCode(kdDesa)];
}

async function loadWilayahNames() {
  try {
    const res = await siskeudesService.getDesa();
    const map: Record<string, { namaDesa: string; namaKecamatan: string }> = {};
    for (const d of res.data || []) {
      map[normVillageCode(d.kdDesa)] = {
        namaDesa: cleanWilayahName(d.namaDesa),
        namaKecamatan: cleanWilayahName(d.namaKecamatan),
      };
    }
    desaInfoMap.value = map;
  } catch {
    // Opsional: tabel tetap tampil dengan kode desa jika master belum terload
  }
}

// Modal Tambah IP
const showAddModal = ref(false);
const selectedAppId = ref('');
const newIp = ref('');
const newIpDesc = ref('');
const submitting = ref(false);
const modalError = ref<string | null>(null);

// Modal Edit IP
const showEditIpModal = ref(false);
const editingAppId = ref('');
const editingIpId = ref<number | null>(null);
const editingIpAddress = ref('');
const editingIpDesc = ref('');
const editSubmitting = ref(false);
const editModalError = ref<string | null>(null);

// Modal Kelola Otorisasi Desa
const showManageVillageModal = ref(false);
const villageAppId = ref('');
const villageSelectedCodes = ref<string[]>([]);
const villageSubmitting = ref(false);
const villageModalError = ref<string | null>(null);

const ipColumns: TableColumn[] = [
  { key: 'ipAddress', label: 'Alamat IP', width: '160px' },
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'organization', label: 'Instansi / Desa' },
  { key: 'description', label: 'Keterangan' },
  { key: 'status', label: 'Status App', width: '130px' },
  { key: 'actions', label: 'Aksi', width: '130px' },
];

const desaColumns: TableColumn[] = [
  { key: 'kdDesa', label: 'Kode Desa', width: '130px' },
  { key: 'namaKecamatan', label: 'Kecamatan', width: '150px' },
  { key: 'namaDesa', label: 'Nama Desa', width: '170px' },
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'organization', label: 'Instansi / Desa' },
  { key: 'status', label: 'Status App', width: '120px' },
  { key: 'actions', label: 'Aksi', width: '130px' },
];

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const res = await applicationsService.getApplications();
    applications.value = res.data || [];
    if (applications.value.length > 0 && !selectedAppId.value) {
      selectedAppId.value = applications.value[0].id;
    }
  } catch (err: any) {
    error.value = err?.message || 'Gagal memuat data whitelist dari server.';
  } finally {
    loading.value = false;
  }
}

// Flat list of all whitelisted IPs across apps
const allIps = computed(() => {
  const result: any[] = [];
  for (const app of applications.value) {
    if (app.ipWhitelists && app.ipWhitelists.length > 0) {
      for (const ip of app.ipWhitelists) {
        result.push({
          id: `ip-${ip.id}`,
          rawId: ip.id,
          appId: app.id,
          appName: app.appName,
          organization: app.organization || '-',
          organizationId: app.organizationId ?? null,
          createdByUserId: app.createdByUserId ?? null,
          status: app.status,
          ipAddress: ip.ipAddress,
          description: ip.description || '-',
          createdAt: ip.createdAt,
        });
      }
    }
  }
  return result;
});

// Filtered IPs
const filteredIps = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) return allIps.value;
  return allIps.value.filter(
    (item) =>
      item.ipAddress.toLowerCase().includes(q) ||
      item.appName.toLowerCase().includes(q) ||
      item.organization.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q),
  );
});

// Flat list of all village access authorizations across apps
const allVillageAccess = computed(() => {
  const result: any[] = [];
  for (const app of applications.value) {
    if (app.villageAccess && app.villageAccess.length > 0) {
      for (const v of app.villageAccess) {
        result.push({
          id: `v-${v.id}`,
          rawId: v.id,
          appId: app.id,
          appName: app.appName,
          organization: app.organization || '-',
          organizationId: app.organizationId ?? null,
          createdByUserId: app.createdByUserId ?? null,
          status: app.status,
          kdDesa: v.kdDesa,
          namaKecamatan: getDesaInfo(v.kdDesa)?.namaKecamatan || '-',
          namaDesa: getDesaInfo(v.kdDesa)?.namaDesa || '-',
          createdAt: v.createdAt,
        });
      }
    }
  }
  return result;
});

// Filtered Village Access
const filteredVillageAccess = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) return allVillageAccess.value;
  return allVillageAccess.value.filter(
    (item) =>
      item.kdDesa.toLowerCase().includes(q) ||
      item.namaDesa.toLowerCase().includes(q) ||
      item.namaKecamatan.toLowerCase().includes(q) ||
      item.appName.toLowerCase().includes(q) ||
      item.organization.toLowerCase().includes(q),
  );
});

const appSelectOptions = computed<SelectOption[]>(() => {
  return applications.value.map((a) => ({
    label: `${a.appName} (${a.organization || 'Aplikasi Pihak Ketiga'})`,
    value: a.id,
  }));
});

// Action IP: Tambah
async function handleAddIpSubmit() {
  modalError.value = null;
  if (!selectedAppId.value) {
    modalError.value = 'Pilih aplikasi target terlebih dahulu.';
    return;
  }
  if (!newIp.value.trim()) {
    modalError.value = 'Alamat IP wajib diisi.';
    return;
  }

  submitting.value = true;
  try {
    await applicationsService.addIpWhitelist(
      selectedAppId.value,
      newIp.value.trim(),
      newIpDesc.value.trim(),
    );
    notification.success('IP Ditambahkan', `Alamat IP '${newIp.value.trim()}' berhasil didaftarkan ke whitelist.`);
    newIp.value = '';
    newIpDesc.value = '';
    showAddModal.value = false;
    await loadData();
  } catch (err: any) {
    modalError.value = err?.response?.data?.message || err?.message || 'Gagal menambahkan IP Whitelist.';
  } finally {
    submitting.value = false;
  }
}

// Action IP: Edit
function openEditIp(item: any) {
  editingAppId.value = item.appId;
  editingIpId.value = item.rawId;
  editingIpAddress.value = item.ipAddress;
  editingIpDesc.value = item.description === '-' ? '' : item.description;
  editModalError.value = null;
  showEditIpModal.value = true;
}

async function handleEditIpSubmit() {
  if (!editingAppId.value || !editingIpId.value) return;
  const ip = editingIpAddress.value.trim();
  editModalError.value = null;
  if (!ip) {
    editModalError.value = 'Alamat IP wajib diisi.';
    return;
  }

  editSubmitting.value = true;
  try {
    await applicationsService.updateIpWhitelist(
      editingAppId.value,
      editingIpId.value,
      ip,
      editingIpDesc.value.trim(),
    );
    notification.success('IP Diperbarui', `Alamat IP '${ip}' berhasil diperbarui.`);
    showEditIpModal.value = false;
    await loadData();
  } catch (err: any) {
    editModalError.value = err?.response?.data?.message || err?.message || 'Gagal memperbarui IP Whitelist.';
  } finally {
    editSubmitting.value = false;
  }
}

// Action IP: Hapus
async function handleDeleteIp(item: any) {
  if (!confirm(`Apakah Anda yakin ingin menghapus alamat IP '${item.ipAddress}' dari aplikasi '${item.appName}'?`)) {
    return;
  }
  try {
    await applicationsService.deleteIpWhitelist(item.appId, item.rawId);
    notification.success('IP Dihapus', `Alamat IP '${item.ipAddress}' berhasil dicabut dari whitelist.`);
    await loadData();
  } catch (err: any) {
    notification.error('Gagal Hapus IP', err?.response?.data?.message || err?.message || 'Gagal menghapus IP whitelist.');
  }
}

// Action Desa: Buka Modal Kelola Desa
function openManageVillage(appId?: string) {
  villageModalError.value = null;
  const targetId = appId || selectedAppId.value || (applications.value[0]?.id ?? '');
  if (!targetId) {
    notification.warning('Pilih Aplikasi', 'Belum ada aplikasi yang terdaftar.');
    return;
  }
  villageAppId.value = targetId;
  const targetApp = applications.value.find((a) => a.id === targetId);
  villageSelectedCodes.value = targetApp?.villageAccess?.map((v) => normVillageCode(v.kdDesa)) || [];
  showManageVillageModal.value = true;
}

function handleVillageAppChange(newAppId: string | number) {
  const strId = String(newAppId);
  villageAppId.value = strId;
  const targetApp = applications.value.find((a) => a.id === strId);
  villageSelectedCodes.value = targetApp?.villageAccess?.map((v) => normVillageCode(v.kdDesa)) || [];
}

async function handleSaveVillageAccess() {
  if (!villageAppId.value) return;
  villageSubmitting.value = true;
  villageModalError.value = null;
  try {
    await applicationsService.updateVillageAccess(villageAppId.value, villageSelectedCodes.value);
    const targetApp = applications.value.find((a) => a.id === villageAppId.value);
    notification.success(
      'Otorisasi Desa Disimpan',
      `Otorisasi ${villageSelectedCodes.value.length} desa untuk aplikasi '${targetApp?.appName || ''}' berhasil diperbarui.`,
    );
    showManageVillageModal.value = false;
    await loadData();
  } catch (err: any) {
    villageModalError.value = err?.response?.data?.message || err?.message || 'Gagal memperbarui otorisasi desa.';
  } finally {
    villageSubmitting.value = false;
  }
}

// Action Desa: Cabut Satu Desa
async function handleDeleteVillage(item: any) {
  const desaName = item.namaDesa !== '-' ? ` (${item.namaDesa})` : '';
  if (!confirm(`Apakah Anda yakin ingin mencabut otorisasi kode desa '${item.kdDesa}'${desaName} dari aplikasi '${item.appName}'?`)) {
    return;
  }
  try {
    await applicationsService.deleteVillageAccess(item.appId, item.kdDesa);
    notification.success('Otorisasi Dicabut', `Kode desa '${item.kdDesa}' berhasil dicabut.`);
    await loadData();
  } catch (err: any) {
    notification.error('Gagal Mencabut', err?.response?.data?.message || err?.message || 'Gagal mencabut otorisasi desa.');
  }
}

onMounted(async () => {
  await loadData();
  loadWilayahNames();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
              Keamanan Jaringan & Pembatasan Data
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Rekapitulasi Whitelist IP & Otorisasi Desa
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Daftar seluruh IP address yang diizinkan dan kode desa yang diotorisasi pada semua aplikasi gateway.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadData"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
          <BaseButton
            v-if="activeTab === 'ip' && canCreateWhitelist"
            variant="primary"
            size="sm"
            @click="showAddModal = true"
          >
            <Plus class="w-4 h-4" />
            Tambah IP ke Aplikasi
          </BaseButton>
          <BaseButton
            v-else-if="activeTab === 'desa' && canManageVillages"
            variant="primary"
            size="sm"
            @click="openManageVillage()"
          >
            <SlidersHorizontal class="w-4 h-4" />
            Atur Otorisasi Desa
          </BaseButton>
        </div>
      </div>

      <!-- Navigation Tabs & Search Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div class="flex items-center gap-2 text-xs font-medium">
          <button
            type="button"
            :class="[
              'pb-2 px-3 transition-colors border-b-2 font-semibold cursor-pointer',
              activeTab === 'ip'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            ]"
            @click="activeTab = 'ip'"
          >
            IP Whitelist Aktif ({{ allIps.length }})
          </button>
          <button
            type="button"
            :class="[
              'pb-2 px-3 transition-colors border-b-2 font-semibold cursor-pointer',
              activeTab === 'desa'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            ]"
            @click="activeTab = 'desa'"
          >
            Otorisasi Desa Aktif ({{ allVillageAccess.length }})
          </button>
        </div>

        <!-- Quick Search Bar -->
        <div class="w-full sm:w-72">
          <BaseInput
            v-model="searchQuery"
            :placeholder="activeTab === 'ip' ? 'Cari IP, aplikasi, instansi...' : 'Cari desa, kecamatan, aplikasi...'"
          >
            <template #prefix>
              <Search class="w-3.5 h-3.5 text-slate-400" />
            </template>
            <template
              v-if="searchQuery"
              #suffix
            >
              <button
                type="button"
                class="text-slate-400 hover:text-slate-600 cursor-pointer"
                @click="searchQuery = ''"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </template>
          </BaseInput>
        </div>
      </div>

      <!-- TAB 1: IP Whitelist -->
      <template v-if="activeTab === 'ip'">
        <BaseCard no-padding>
          <DataTable
            :columns="ipColumns"
            :items="filteredIps"
            :loading="loading"
            :error="error"
            empty-title="Belum Ada IP Whitelist"
            empty-description="Belum ada alamat IP yang didaftarkan atau cocok dengan pencarian."
            @retry="loadData"
          >
            <template #cell(ipAddress)="{ value }">
              <span class="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {{ value }}
              </span>
            </template>

            <template #cell(status)="{ value }">
              <BaseBadge
                :variant="value"
                with-dot
              >
                {{ value }}
              </BaseBadge>
            </template>

            <template #cell(actions)="{ item }">
              <div class="flex items-center gap-1">
                <button
                  v-if="canEditWhitelistItem(item)"
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                  title="Edit Alamat IP"
                  @click="openEditIp(item)"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
                <button
                  v-if="canDeleteWhitelistItem(item)"
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                  title="Hapus IP dari Whitelist"
                  @click="handleDeleteIp(item)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition cursor-pointer"
                  title="Buka Detail Aplikasi"
                  @click="router.push(`/applications/${item.appId}`)"
                >
                  <Eye class="w-3.5 h-3.5" />
                </button>
              </div>
            </template>
          </DataTable>
        </BaseCard>
      </template>

      <!-- TAB 2: Otorisasi Desa -->
      <template v-else>
        <BaseCard no-padding>
          <DataTable
            :columns="desaColumns"
            :items="filteredVillageAccess"
            :loading="loading"
            :error="error"
            :page-size="15"
            :page-size-options="[10, 15, 25, 50, 100]"
            empty-title="Belum Ada Otorisasi Desa"
            empty-description="Belum ada kode desa yang diberikan hak akses atau cocok dengan pencarian."
            @retry="loadData"
          >
            <template #cell(kdDesa)="{ value }">
              <span class="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                {{ value }}
              </span>
            </template>

            <template #cell(namaKecamatan)="{ value }">
              <span class="text-xs font-medium text-slate-800">
                {{ value }}
              </span>
            </template>

            <template #cell(namaDesa)="{ value }">
              <span class="text-xs font-semibold text-slate-900">
                {{ value }}
              </span>
            </template>

            <template #cell(status)="{ value }">
              <BaseBadge
                :variant="value"
                with-dot
              >
                {{ value }}
              </BaseBadge>
            </template>

            <template #cell(actions)="{ item }">
              <div class="flex items-center gap-1">
                <button
                  v-if="canEditWhitelistItem(item)"
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                  title="Kelola Otorisasi Desa Aplikasi"
                  @click="openManageVillage(item.appId)"
                >
                  <SlidersHorizontal class="w-3.5 h-3.5" />
                </button>
                <button
                  v-if="canDeleteWhitelistItem(item)"
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition cursor-pointer"
                  title="Cabut Otorisasi Desa Ini"
                  @click="handleDeleteVillage(item)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  class="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition cursor-pointer"
                  title="Buka Detail Aplikasi"
                  @click="router.push(`/applications/${item.appId}`)"
                >
                  <Eye class="w-3.5 h-3.5" />
                </button>
              </div>
            </template>
          </DataTable>
        </BaseCard>
      </template>
    </div>

    <!-- MODAL TAMBAH IP DARI WHITELIST PAGE -->
    <BaseModal
      :open="showAddModal"
      title="Tambah Alamat IP Whitelist"
      subtitle="Pilih aplikasi terdaftar dan masukkan IP address server yang diizinkan"
      size="md"
      @update:open="showAddModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleAddIpSubmit"
      >
        <div
          v-if="modalError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ modalError }}
        </div>

        <BaseSelect
          v-model="selectedAppId"
          label="Pilih Aplikasi Target"
          :options="appSelectOptions"
          required
        />

        <BaseInput
          v-model="newIp"
          label="Alamat IP (IPv4 / IPv6)"
          placeholder="contoh: 192.168.1.100 atau 127.0.0.1"
          required
        />

        <BaseInput
          v-model="newIpDesc"
          label="Keterangan / Deskripsi Server"
          placeholder="contoh: Server Aplikasi Desa Lapoa"
        />

        <div class="pt-2 flex justify-end gap-2 border-t border-slate-100">
          <BaseButton
            variant="secondary"
            size="sm"
            type="button"
            @click="showAddModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            type="submit"
            :loading="submitting"
          >
            Simpan IP Whitelist
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL EDIT IP WHITELIST -->
    <BaseModal
      :open="showEditIpModal"
      title="Edit Alamat IP Whitelist"
      subtitle="Perbarui alamat IP atau keterangan server aplikasi"
      size="md"
      @update:open="showEditIpModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleEditIpSubmit"
      >
        <div
          v-if="editModalError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ editModalError }}
        </div>

        <BaseInput
          v-model="editingIpAddress"
          label="Alamat IP (IPv4 / IPv6)"
          placeholder="contoh: 192.168.1.100 atau 127.0.0.1"
          required
        />

        <BaseInput
          v-model="editingIpDesc"
          label="Keterangan / Deskripsi Server"
          placeholder="contoh: Server Utama Diskominfo"
        />

        <div class="pt-2 flex justify-end gap-2 border-t border-slate-100">
          <BaseButton
            variant="secondary"
            size="sm"
            type="button"
            @click="showEditIpModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            type="submit"
            :loading="editSubmitting"
          >
            Simpan Perubahan
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL ATUR & KELOLA OTORISASI DESA DARI WHITELIST PAGE -->
    <BaseModal
      :open="showManageVillageModal"
      title="Kelola Otorisasi Akses Desa Aplikasi"
      subtitle="Pilih aplikasi target dan atur daftar desa yang berhak diakses dari database SISKEUDES"
      size="xl"
      @update:open="showManageVillageModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleSaveVillageAccess"
      >
        <div
          v-if="villageModalError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ villageModalError }}
        </div>

        <BaseSelect
          :model-value="villageAppId"
          label="Aplikasi Target"
          :options="appSelectOptions"
          required
          @update:model-value="handleVillageAppChange"
        />

        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
            Pilih Desa yang Diotorisasi
          </label>
          <VillageSelector
            v-model="villageSelectedCodes"
            max-height="max-h-80"
          />
        </div>

        <div class="pt-2 flex items-center justify-between border-t border-slate-100">
          <p class="text-xs text-slate-500">
            Terpilih: <span class="font-bold text-slate-800">{{ villageSelectedCodes.length }}</span> desa
          </p>
          <div class="flex gap-2">
            <BaseButton
              variant="secondary"
              size="sm"
              type="button"
              @click="showManageVillageModal = false"
            >
              Batal
            </BaseButton>
            <BaseButton
              variant="primary"
              size="sm"
              type="submit"
              :loading="villageSubmitting"
            >
              Simpan Otorisasi ({{ villageSelectedCodes.length }} Desa)
            </BaseButton>
          </div>
        </div>
      </form>
    </BaseModal>
  </DashboardLayout>
</template>
