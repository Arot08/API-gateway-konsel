<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import VillageSelector from '@/components/applications/VillageSelector.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import applicationsService from '@/services/applications.service';
import organizationService from '@/services/organization.service';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import type { OrganizationOption } from '@/types/organization.types';
import {
  type ClientApplication,
  type CreateApplicationPayload,
  type RegisterAppResponseData,
  type GatewayApiDefinition,
  GATEWAY_API_CATALOG,
} from '@/types/application.types';
import { Search, Plus, Eye, RefreshCw, Copy, Check, AlertTriangle, Trash2 } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const notification = useNotificationStore();

const canCreateApp = computed(() => authStore.can('applications', 'create'));
const organizationOptions = ref<OrganizationOption[]>([]);

function canDeleteApp(app: Record<string, any>): boolean {
  return authStore.canAccessRecord('applications', 'delete', app);
}

async function handleDeleteApp(app: Record<string, any>) {
  if (!confirm(`Yakin ingin menghapus aplikasi '${app.appName}' (${app.clientId})?`)) {
    return;
  }
  try {
    await applicationsService.deleteApplication(app.id);
    notification.success('Aplikasi Dihapus', `Aplikasi '${app.appName}' berhasil dihapus.`);
    await loadApplications();
  } catch (err: any) {
    notification.error('Gagal Menghapus Aplikasi', err?.message || 'Tidak dapat menghapus aplikasi.');
  }
}

// State List
const applications = ref<ClientApplication[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const searchQuery = ref('');
const statusFilter = ref<string>('ALL');

// State Register Modal
const showRegisterModal = ref(false);
const submitting = ref(false);
const formError = ref<string | null>(null);

const form = ref<{
  appName: string;
  organization: string;
  organizationId: string;
  rateLimitPerMinute: number;
  whitelistedIps: string;
  villageCodes: string[];
  selectedScopes: string[];
}>({
  appName: '',
  organization: '',
  organizationId: authStore.user?.organizationId || '',
  rateLimitPerMinute: 60,
  whitelistedIps: '127.0.0.1',
  villageCodes: ['01.2003'],
  selectedScopes: ['siskeudes:wilayah:read'],
});

// State Secret Reveal Modal
const showSecretModal = ref(false);
const registeredResult = ref<RegisterAppResponseData | null>(null);
const copiedSecret = ref(false);

// Katalog Hak Akses API Gateway (Sinkron langsung dari Swagger)
const apiCatalog = ref<GatewayApiDefinition[]>(GATEWAY_API_CATALOG);

const columns: TableColumn[] = [
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'organization', label: 'Instansi / Desa' },
  { key: 'clientId', label: 'Client ID', width: '190px' },
  { key: 'status', label: 'Status', width: '140px' },
  { key: 'rateLimit', label: 'Rate Limit', width: '130px' },
  { key: 'actions', label: 'Aksi', width: '110px' },
];

async function loadApplications() {
  loading.value = true;
  error.value = null;
  try {
    const [res, catalog, orgOpts] = await Promise.all([
      applicationsService.getApplications(),
      applicationsService.getApiCatalogFromSwagger(),
      organizationService.getOptions().catch(() => [] as OrganizationOption[]),
    ]);
    applications.value = res.data || [];
    organizationOptions.value = orgOpts;
    if (catalog && catalog.length > 0) {
      apiCatalog.value = catalog;
    }
  } catch (err: any) {
    error.value = err?.message || 'Gagal memuat daftar aplikasi dari server.';
  } finally {
    loading.value = false;
  }
}

// Filtered apps based on search query and status filter
const filteredApplications = computed(() => {
  return applications.value.filter((app) => {
    const matchesSearch =
      !searchQuery.value ||
      app.appName.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      app.clientId.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (app.organization && app.organization.toLowerCase().includes(searchQuery.value.toLowerCase()));

    const matchesStatus =
      statusFilter.value === 'ALL' || app.status === statusFilter.value;

    return matchesSearch && matchesStatus;
  });
});

async function handleRegister() {
  formError.value = null;
  if (!form.value.appName.trim()) {
    formError.value = 'Nama aplikasi wajib diisi.';
    return;
  }

  const scopes = Array.from(new Set(form.value.selectedScopes));

  const ips = form.value.whitelistedIps
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);

  const villages = Array.from(new Set(form.value.villageCodes));

  const payload: CreateApplicationPayload = {
    appName: form.value.appName.trim(),
    organization: form.value.organization.trim() || undefined,
    organizationId: form.value.organizationId || undefined,
    rateLimitPerMinute: Number(form.value.rateLimitPerMinute) || 60,
    whitelistedIps: ips,
    villageCodes: villages,
    scopes,
  };

  submitting.value = true;
  try {
    const res = await applicationsService.registerApplication(payload);
    registeredResult.value = res.data;
    notification.success('Pendaftaran Berhasil', `Aplikasi '${res.data.appName}' berhasil didaftarkan.`);
    showRegisterModal.value = false;
    showSecretModal.value = true;

    // Reset form
    form.value.appName = '';
    form.value.organization = '';

    // Reload list
    loadApplications();
  } catch (err: any) {
    formError.value = err?.message || 'Gagal mendaftarkan aplikasi.';
  } finally {
    submitting.value = false;
  }
}

function copySecretToClipboard() {
  if (registeredResult.value?.clientSecret) {
    navigator.clipboard.writeText(registeredResult.value.clientSecret);
    copiedSecret.value = true;
    notification.success('Secret Disalin', 'Client Secret telah disalin ke clipboard.');
    setTimeout(() => {
      copiedSecret.value = false;
    }, 2000);
  }
}

onMounted(() => {
  loadApplications();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">
              Integrasi Eksternal
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Manajemen Aplikasi Terdaftar
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Daftar aplikasi pihak ketiga, sistem informasi desa, dan OPD yang terintegrasi ke API Gateway.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadApplications"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
          <BaseButton
            v-if="canCreateApp"
            variant="primary"
            size="sm"
            @click="showRegisterModal = true"
          >
            <Plus class="w-4 h-4" />
            Daftarkan Aplikasi
          </BaseButton>
        </div>
      </div>

      <!-- Filter Bar -->
      <BaseCard no-padding>
        <div class="p-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100">
          <div class="w-full sm:w-80">
            <BaseInput
              v-model="searchQuery"
              placeholder="Cari aplikasi atau Client ID..."
            >
              <template #prefix>
                <Search class="w-4 h-4 text-slate-400" />
              </template>
            </BaseInput>
          </div>

          <!-- Status Filters -->
          <div class="flex items-center gap-1.5 self-start sm:self-auto overflow-x-auto w-full sm:w-auto">
            <button
              v-for="status in ['ALL', 'APPROVED', 'PENDING', 'SUSPENDED', 'REJECTED']"
              :key="status"
              type="button"
              :class="[
                'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors select-none',
                statusFilter === status
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 border border-slate-200',
              ]"
              @click="statusFilter = status"
            >
              {{ status }}
            </button>
          </div>
        </div>

        <DataTable
          :columns="columns"
          :items="filteredApplications"
          :loading="loading"
          :error="error"
          empty-title="Belum Ada Aplikasi"
          empty-description="Tidak ditemukan aplikasi yang cocok dengan kriteria pencarian atau status filter."
          @retry="loadApplications"
        >
          <template #cell(appName)="{ item }">
            <div>
              <span class="font-semibold text-slate-900 block text-xs">
                {{ item.appName }}
              </span>
              <span class="text-[11px] text-slate-400">
                Terdaftar: {{ new Date(item.createdAt).toLocaleDateString('id-ID') }}
              </span>
            </div>
          </template>

          <template #cell(clientId)="{ value }">
            <span class="font-mono text-xs text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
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

          <template #cell(rateLimit)="{ item }">
            <span class="text-xs text-slate-700">
              {{ item.rateLimitPerMinute }} req/menit
            </span>
          </template>

          <template #cell(actions)="{ item }">
            <div class="flex items-center gap-1.5">
              <BaseButton
                variant="outline"
                size="sm"
                @click="router.push(`/applications/${item.id}`)"
              >
                <Eye class="w-3.5 h-3.5" />
                Detail
              </BaseButton>
              <BaseButton
                v-if="canDeleteApp(item)"
                variant="danger"
                size="sm"
                title="Hapus Aplikasi"
                @click="handleDeleteApp(item)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </BaseButton>
            </div>
          </template>
        </DataTable>
      </BaseCard>
    </div>

    <!-- MODAL PENDAFTARAN APLIKASI BARU -->
    <BaseModal
      :open="showRegisterModal"
      title="Daftarkan Aplikasi Eksternal Baru"
      subtitle="Membuat Client ID dan menerbitkan Client Secret berkekuatan tinggi"
      size="xl"
      @update:open="showRegisterModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleRegister"
      >
        <div
          v-if="formError"
          class="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200"
        >
          {{ formError }}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <BaseInput
            v-model="form.appName"
            label="Nama Aplikasi"
            placeholder="contoh: Portal Desa Lapoa"
            required
          />
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">
              Master Organisasi / OPD Pemilik
            </label>
            <select
              v-model="form.organizationId"
              class="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="">
                -- Pilih Organisasi (atau isi manual di bawah) --
              </option>
              <option
                v-for="org in organizationOptions"
                :key="org.id"
                :value="org.id"
              >
                [{{ org.code }}] {{ org.name }}
              </option>
            </select>
          </div>
        </div>

        <BaseInput
          v-if="!form.organizationId"
          v-model="form.organization"
          label="Nama Instansi / Pemerintah Desa (Manual)"
          placeholder="contoh: Pemerintah Desa Lapoa / Kec. Tinanggea"
        />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <BaseInput
            v-model.number="form.rateLimitPerMinute"
            label="Rate Limit (Permintaan per Menit)"
            type="number"
            placeholder="60"
          />
          <BaseInput
            v-model="form.whitelistedIps"
            label="IP Whitelist Awal (Pisahkan Koma)"
            placeholder="contoh: 127.0.0.1, 10.0.0.1"
            hint="IP server yang diizinkan memanggil OAuth token"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
            Otorisasi Akses Desa / Wilayah SISKEUDES
          </label>
          <VillageSelector
            v-model="form.villageCodes"
            max-height="max-h-60"
          />
        </div>

        <!-- Scopes Selection -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
            Pilih Hak Akses API Awal
          </label>
          <div class="space-y-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 max-h-48 overflow-y-auto">
            <label
              v-for="api in apiCatalog"
              :key="api.id"
              class="flex items-start gap-2.5 p-2 rounded-lg border transition-all cursor-pointer select-none"
              :class="
                form.selectedScopes.includes(api.scope)
                  ? 'bg-blue-50/70 border-blue-300 text-blue-900 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              "
            >
              <input
                v-model="form.selectedScopes"
                type="checkbox"
                :value="api.scope"
                class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4 mt-0.5"
              >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono bg-blue-100 text-blue-700">
                    {{ api.method }}
                  </span>
                  <span class="font-bold text-xs truncate">
                    {{ api.name }}
                  </span>
                </div>
                <div class="text-[10px] text-slate-500 truncate mt-0.5">
                  {{ api.path }} &bull; {{ api.description }}
                </div>
              </div>
            </label>
          </div>
        </div>

        <div class="pt-2 flex justify-end gap-2 border-t border-slate-100">
          <BaseButton
            variant="secondary"
            size="sm"
            type="button"
            @click="showRegisterModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            type="submit"
            :loading="submitting"
          >
            Daftarkan Aplikasi
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL PENAMPILAN SECRET SATU KALI -->
    <BaseModal
      :open="showSecretModal"
      title="Aplikasi Berhasil Didaftarkan!"
      subtitle="Kredensial OAuth 2.0 telah diterbitkan"
      size="md"
      :close-on-backdrop="false"
      @update:open="showSecretModal = $event"
    >
      <div
        v-if="registeredResult"
        class="space-y-4 text-xs"
      >
        <div class="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 flex items-start gap-2.5">
          <AlertTriangle class="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p class="leading-relaxed">
            <strong>PERINGATAN PENTING:</strong> Simpan Client Secret ini sekarang. Demi keamanan, secret ini <strong>hanya ditampilkan satu kali ini saja</strong> dan tidak akan dapat dibuka kembali di masa mendatang.
          </p>
        </div>

        <div>
          <label class="block text-slate-500 mb-1 font-medium">Client ID</label>
          <div class="p-2.5 bg-slate-100 rounded-lg font-mono text-slate-900 font-bold border border-slate-200 select-all">
            {{ registeredResult.clientId }}
          </div>
        </div>

        <div>
          <label class="block text-slate-500 mb-1 font-medium">Client Secret (Rahasia)</label>
          <div class="p-2.5 bg-slate-900 rounded-lg font-mono text-emerald-400 font-bold border border-slate-800 flex items-center justify-between select-all">
            <span class="truncate">{{ registeredResult.clientSecret }}</span>
            <button
              type="button"
              class="ml-2 p-1.5 rounded bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0"
              title="Salin Secret"
              @click="copySecretToClipboard"
            >
              <Check
                v-if="copiedSecret"
                class="w-4 h-4 text-emerald-400"
              />
              <Copy
                v-else
                class="w-4 h-4"
              />
            </button>
          </div>
        </div>

        <div class="p-3 bg-slate-50 rounded-lg text-slate-600 border border-slate-200">
          Status Awal: <BaseBadge
            variant="PENDING"
            with-dot
          >
            PENDING
          </BaseBadge>
          <p class="mt-1 text-[11px] text-slate-400">
            Aplikasi harus diaktifkan (APPROVED) oleh Super Admin sebelum token OAuth dapat diterbitkan.
          </p>
        </div>
      </div>

      <template #footer>
        <BaseButton
          variant="primary"
          size="sm"
          @click="showSecretModal = false"
        >
          Saya Sudah Menyimpan Secret Ini
        </BaseButton>
      </template>
    </BaseModal>
  </DashboardLayout>
</template>
