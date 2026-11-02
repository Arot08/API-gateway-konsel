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
import applicationsService from '@/services/applications.service';
import { useNotificationStore } from '@/stores/notification.store';
import type { ClientApplication } from '@/types/application.types';
import { Plus, RefreshCw, Eye } from 'lucide-vue-next';

const router = useRouter();
const notification = useNotificationStore();

const activeTab = ref<'ip' | 'desa'>('ip');
const applications = ref<ClientApplication[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);

// Modal Add IP
const showAddModal = ref(false);
const selectedAppId = ref('');
const newIp = ref('');
const newIpDesc = ref('');
const submitting = ref(false);
const modalError = ref<string | null>(null);

const ipColumns: TableColumn[] = [
  { key: 'ipAddress', label: 'Alamat IP', width: '160px' },
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'organization', label: 'Instansi / Desa' },
  { key: 'description', label: 'Keterangan' },
  { key: 'status', label: 'Status App', width: '130px' },
  { key: 'actions', label: 'Aksi', width: '100px' },
];

const desaColumns: TableColumn[] = [
  { key: 'kdDesa', label: 'Kode Desa', width: '140px' },
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'organization', label: 'Instansi / Desa' },
  { key: 'status', label: 'Status App', width: '130px' },
  { key: 'actions', label: 'Aksi', width: '100px' },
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
          appId: app.id,
          appName: app.appName,
          organization: app.organization || '-',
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

// Flat list of all village access authorizations across apps
const allVillageAccess = computed(() => {
  const result: any[] = [];
  for (const app of applications.value) {
    if (app.villageAccess && app.villageAccess.length > 0) {
      for (const v of app.villageAccess) {
        result.push({
          id: `v-${v.id}`,
          appId: app.id,
          appName: app.appName,
          organization: app.organization || '-',
          status: app.status,
          kdDesa: v.kdDesa,
          createdAt: v.createdAt,
        });
      }
    }
  }
  return result;
});

const appSelectOptions = computed<SelectOption[]>(() => {
  return applications.value.map((a) => ({
    label: `${a.appName} (${a.clientId})`,
    value: a.id,
  }));
});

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
    notification.success('IP Ditambahkan', `Alamat ${newIp.value} berhasil didaftarkan ke whitelist.`);
    newIp.value = '';
    newIpDesc.value = '';
    showAddModal.value = false;
    await loadData();
  } catch (err: any) {
    modalError.value = err?.message || 'Gagal menambahkan IP Whitelist.';
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadData();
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
            variant="primary"
            size="sm"
            @click="showAddModal = true"
          >
            <Plus class="w-4 h-4" />
            Tambah IP ke Aplikasi
          </BaseButton>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div class="flex items-center gap-2 border-b border-slate-200 text-xs font-medium">
        <button
          type="button"
          :class="[
            'pb-3 px-3 transition-colors border-b-2 font-semibold',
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
            'pb-3 px-3 transition-colors border-b-2 font-semibold',
            activeTab === 'desa'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          ]"
          @click="activeTab = 'desa'"
        >
          Otorisasi Desa Aktif ({{ allVillageAccess.length }})
        </button>
      </div>

      <!-- TAB 1: IP Whitelist -->
      <template v-if="activeTab === 'ip'">
        <BaseCard no-padding>
          <DataTable
            :columns="ipColumns"
            :items="allIps"
            :loading="loading"
            :error="error"
            empty-title="Belum Ada IP Whitelist"
            empty-description="Belum ada alamat IP yang didaftarkan pada aplikasi manapun."
            @retry="loadData"
          >
            <template #cell(ipAddress)="{ value }">
              <span class="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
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
              <BaseButton
                variant="outline"
                size="sm"
                @click="router.push(`/applications/${item.appId}`)"
              >
                <Eye class="w-3.5 h-3.5" />
                Detail
              </BaseButton>
            </template>
          </DataTable>
        </BaseCard>
      </template>

      <!-- TAB 2: Otorisasi Desa -->
      <template v-else>
        <BaseCard no-padding>
          <DataTable
            :columns="desaColumns"
            :items="allVillageAccess"
            :loading="loading"
            :error="error"
            empty-title="Belum Ada Otorisasi Desa"
            empty-description="Belum ada kode desa yang diberikan hak akses pada aplikasi manapun."
            @retry="loadData"
          >
            <template #cell(kdDesa)="{ value }">
              <span class="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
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
              <BaseButton
                variant="outline"
                size="sm"
                @click="router.push(`/applications/${item.appId}`)"
              >
                <Eye class="w-3.5 h-3.5" />
                Detail
              </BaseButton>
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
  </DashboardLayout>
</template>
