<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import VillageSelector from '@/components/applications/VillageSelector.vue';
import LoadingState from '@/components/common/LoadingState.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import applicationsService from '@/services/applications.service';
import { siskeudesService } from '@/services/siskeudes.service';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import {
  type ClientApplication,
  type GatewayApiDefinition,
  GATEWAY_API_CATALOG,
} from '@/types/application.types';
import {
  ArrowLeft,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertOctagon,
  Ban,
  Shield,
  Lock,
  KeyRound,
  CheckSquare,
  Square,
  SlidersHorizontal,
  Trash2,
  Pencil,
  Search,
  X,
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const notification = useNotificationStore();

const appId = route.params.id as string;

const app = ref<ClientApplication | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

// Status action modals
const showStatusConfirm = ref(false);
const targetStatus = ref<'APPROVED' | 'SUSPENDED' | 'REJECTED'>('APPROVED');
const statusUpdating = ref(false);

// Add IP Whitelist Modal
const showAddIpModal = ref(false);
const newIp = ref('');
const newIpDesc = ref('');
const ipSubmitting = ref(false);
const ipError = ref<string | null>(null);

// Edit IP Whitelist Modal
const showEditIpModal = ref(false);
const editingIpId = ref<number | null>(null);
const editingIpAddress = ref('');
const editingIpDesc = ref('');
const editIpSubmitting = ref(false);
const editIpError = ref<string | null>(null);

function openEditIpModal(ip: { id: number; ipAddress: string; description: string | null }) {
  editingIpId.value = ip.id;
  editingIpAddress.value = ip.ipAddress;
  editingIpDesc.value = ip.description || '';
  editIpError.value = null;
  showEditIpModal.value = true;
}

async function handleEditIpSubmit() {
  if (!editingIpId.value) return;
  const ip = editingIpAddress.value.trim();
  editIpError.value = null;

  if (!isValidIp(ip)) {
    editIpError.value = 'Format IP tidak valid. Gunakan format IPv4 (contoh: 192.168.1.1) atau IPv6 (::1).';
    return;
  }

  editIpSubmitting.value = true;
  try {
    await applicationsService.updateIpWhitelist(
      appId,
      editingIpId.value,
      ip,
      editingIpDesc.value.trim(),
    );
    notification.success('IP Berhasil Diperbarui', `Alamat IP ${ip} telah diperbarui.`);
    showEditIpModal.value = false;
    await loadDetail();
  } catch (err: any) {
    editIpError.value = err?.message || 'Gagal memperbarui IP Whitelist.';
  } finally {
    editIpSubmitting.value = false;
  }
}

async function handleDeleteIp(ipId: number, ipAddress: string) {
  if (!confirm(`Apakah Anda yakin ingin menghapus alamat IP '${ipAddress}' dari whitelist?`)) {
    return;
  }
  try {
    await applicationsService.deleteIpWhitelist(appId, ipId);
    notification.success('IP Dihapus', `Alamat IP '${ipAddress}' berhasil dihapus dari whitelist.`);
    await loadDetail();
  } catch (err: any) {
    notification.error('Gagal Hapus IP', err?.message || 'Gagal menghapus IP whitelist.');
  }
}

// Village Access Modal (Add & Edit)
const showVillageModal = ref(false);
const selectedVillageCodes = ref<string[]>([]);
const villageSubmitting = ref(false);
const villageError = ref<string | null>(null);

function openVillageModal() {
  const current =
    app.value?.villageAccess?.map((v) => v.kdDesa) ||
    app.value?.allowedVillages ||
    [];
  selectedVillageCodes.value = [...current];
  villageError.value = null;
  showVillageModal.value = true;
}

// Single Village Delete
const villageToDelete = ref<string | null>(null);
const showDeleteVillageConfirm = ref(false);
const deletingVillage = ref(false);

function promptDeleteVillage(kdDesa: string) {
  villageToDelete.value = kdDesa;
  showDeleteVillageConfirm.value = true;
}

// Scopes / API Access Modal
const showScopesModal = ref(false);
const selectedScopes = ref<string[]>([]);
const scopesSubmitting = ref(false);

// Katalog Hak Akses API Gateway (Sinkron otomatis dari Swagger OpenAPI)
const apiCatalog = ref<GatewayApiDefinition[]>(GATEWAY_API_CATALOG);

function openScopesModal() {
  if (app.value?.scopes) {
    selectedScopes.value = app.value.scopes
      .map((s: any) => (typeof s === 'string' ? s : s.permission?.code || ''))
      .filter(Boolean);
  } else if ((app.value as any)?.scopeCodes) {
    selectedScopes.value = [...(app.value as any).scopeCodes];
  } else {
    selectedScopes.value = [];
  }
  showScopesModal.value = true;
}

function selectAllScopes() {
  const allScopes = Array.from(new Set(apiCatalog.value.map((api) => api.scope)));
  selectedScopes.value = allScopes;
}

function deselectAllScopes() {
  selectedScopes.value = [];
}

async function handleSaveScopes() {
  scopesSubmitting.value = true;
  try {
    await applicationsService.updateScopes(appId, selectedScopes.value);
    notification.success(
      'Hak Akses API Diperbarui',
      `Cakupan izin API untuk aplikasi '${app.value?.appName}' berhasil disimpan.`,
    );
    showScopesModal.value = false;
    await loadDetail();
  } catch (err: any) {
    const msg = err.response?.data?.message || err.message || 'Gagal memperbarui hak akses API.';
    notification.error('Gagal Simpan Scope', Array.isArray(msg) ? msg.join(', ') : msg);
  } finally {
    scopesSubmitting.value = false;
  }
}

async function loadDetail() {
  loading.value = true;
  error.value = null;
  try {
    const [res, catalog] = await Promise.all([
      applicationsService.getApplicationById(appId),
      applicationsService.getApiCatalogFromSwagger(),
    ]);
    app.value = res.data;
    if (catalog && catalog.length > 0) {
      apiCatalog.value = catalog;
    }
  } catch (err: any) {
    error.value = err?.message || 'Gagal memuat detail aplikasi.';
  } finally {
    loading.value = false;
  }
}

function promptStatusChange(status: 'APPROVED' | 'SUSPENDED' | 'REJECTED') {
  if (!authStore.isSuperAdmin) {
    notification.warning(
      'Akses Terbatas',
      'Hanya akun dengan peran SUPER_ADMIN yang memiliki kewenangan mengubah status persetujuan aplikasi.',
    );
    return;
  }
  targetStatus.value = status;
  showStatusConfirm.value = true;
}

async function confirmStatusChange() {
  statusUpdating.value = true;
  try {
    await applicationsService.updateStatus(appId, targetStatus.value);
    notification.success(
      'Status Diperbarui',
      `Status aplikasi '${app.value?.appName}' berhasil diubah menjadi ${targetStatus.value}.`,
    );
    showStatusConfirm.value = false;
    await loadDetail();
  } catch (err: any) {
    notification.error('Gagal Mengubah Status', err?.message || 'Terjadi kesalahan sistem.');
  } finally {
    statusUpdating.value = false;
  }
}

// IP Validation Helper
function isValidIp(ip: string): boolean {
  const clean = ip.trim();
  // IPv4 or CIDR
  const ipv4Regex =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(\/([0-9]|[1-2][0-9]|3[0-2]))?$/;
  // Basic IPv6 check
  const isIpv6 = clean.includes(':') && clean.length >= 2;
  return ipv4Regex.test(clean) || isIpv6;
}

async function handleAddIp() {
  ipError.value = null;
  const ip = newIp.value.trim();

  if (!ip) {
    ipError.value = 'Alamat IP wajib diisi.';
    return;
  }

  if (!isValidIp(ip)) {
    ipError.value = 'Format IP tidak valid. Gunakan format IPv4 (contoh: 192.168.1.1) atau IPv6 (::1).';
    return;
  }

  ipSubmitting.value = true;
  try {
    await applicationsService.addIpWhitelist(appId, ip, newIpDesc.value);
    notification.success('IP Berhasil Ditambahkan', `Alamat ${ip} telah didaftarkan ke whitelist.`);
    newIp.value = '';
    newIpDesc.value = '';
    showAddIpModal.value = false;
    await loadDetail();
  } catch (err: any) {
    ipError.value = err?.message || 'Gagal menambahkan IP Whitelist.';
  } finally {
    ipSubmitting.value = false;
  }
}

async function handleSaveVillages() {
  villageError.value = null;
  villageSubmitting.value = true;
  try {
    await applicationsService.updateVillageAccess(appId, selectedVillageCodes.value);
    notification.success(
      'Otorisasi Desa Diperbarui',
      `Otorisasi ${selectedVillageCodes.value.length} desa berhasil disimpan ke database.`,
    );
    showVillageModal.value = false;
    await loadDetail();
  } catch (err: any) {
    villageError.value = err?.message || 'Gagal menyimpan otorisasi desa.';
  } finally {
    villageSubmitting.value = false;
  }
}

async function confirmDeleteVillage() {
  if (!villageToDelete.value) return;
  deletingVillage.value = true;
  try {
    await applicationsService.deleteVillageAccess(appId, villageToDelete.value);
    notification.success(
      'Otorisasi Dicabut',
      `Kode desa ${villageToDelete.value} berhasil dihapus dari aplikasi.`,
    );
    showDeleteVillageConfirm.value = false;
    villageToDelete.value = null;
    await loadDetail();
  } catch (err: any) {
    notification.error('Gagal Mencabut', err?.message || 'Terjadi kesalahan sistem.');
  } finally {
    deletingVillage.value = false;
  }
}

// Master wilayah: pemetaan kode desa -> nama desa & kecamatan
const desaInfoMap = ref<Record<string, { namaDesa: string; namaKecamatan: string }>>({});

function normVillageCode(code: string): string {
  const t = (code || '').trim();
  return t.endsWith('.') ? t.slice(0, -1) : t;
}

function getDesaInfo(kdDesa: string) {
  return desaInfoMap.value[normVillageCode(kdDesa)];
}

function cleanWilayahName(name?: string): string {
  return (name || '')
    .replace(/^PEMERINTAH DESA\s+/i, '')
    .replace(/^KECAMATAN\s+/i, '');
}

// Filter tabel otorisasi desa
const villageSearch = ref('');
const villageKecFilter = ref('');

const kecamatanOptions = computed(() => {
  const set = new Set<string>();
  for (const v of app.value?.villageAccess || []) {
    const kec = getDesaInfo(v.kdDesa)?.namaKecamatan;
    if (kec) set.add(kec);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
});

const filteredVillageAccess = computed(() => {
  const q = villageSearch.value.toLowerCase().trim();
  return (app.value?.villageAccess || []).filter((v) => {
    const info = getDesaInfo(v.kdDesa);
    if (villageKecFilter.value && info?.namaKecamatan !== villageKecFilter.value) {
      return false;
    }
    if (!q) return true;
    return (
      v.kdDesa.toLowerCase().includes(q) ||
      (info?.namaDesa || '').toLowerCase().includes(q) ||
      (info?.namaKecamatan || '').toLowerCase().includes(q)
    );
  });
});

const hasVillageFilter = computed(() => !!villageSearch.value || !!villageKecFilter.value);

function resetVillageFilter() {
  villageSearch.value = '';
  villageKecFilter.value = '';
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
    // Nama wilayah bersifat pelengkap; tabel tetap tampil dengan kode desa
  }
}

onMounted(async () => {
  await loadDetail();
  loadWilayahNames();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Top header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div class="flex items-center gap-3">
          <BaseButton
            variant="outline"
            size="sm"
            @click="router.back()"
          >
            <ArrowLeft class="w-4 h-4" />
            Kembali
          </BaseButton>
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-xl font-bold text-slate-900 tracking-tight">
                {{ app?.appName || 'Detail Aplikasi' }}
              </h1>
              <BaseBadge
                v-if="app"
                :variant="app.status"
                with-dot
              >
                {{ app.status }}
              </BaseBadge>
            </div>
            <p class="text-xs text-slate-500 font-mono mt-0.5">
              Client ID: {{ app?.clientId || appId }}
            </p>
          </div>
        </div>

        <div
          v-if="app"
          class="flex items-center gap-2 flex-wrap"
        >
          <!-- Approval Action Buttons (berbasis permission applications:approve) -->
          <template v-if="authStore.can('applications', 'approve')">
            <BaseButton
              v-if="app.status !== 'APPROVED'"
              variant="primary"
              size="sm"
              @click="promptStatusChange('APPROVED')"
            >
              <CheckCircle2 class="w-4 h-4" />
              Setujui (Approve)
            </BaseButton>

            <BaseButton
              v-if="app.status !== 'SUSPENDED'"
              variant="outline"
              size="sm"
              @click="promptStatusChange('SUSPENDED')"
            >
              <AlertOctagon class="w-4 h-4 text-amber-600" />
              Tangguhkan
            </BaseButton>

            <BaseButton
              v-if="app.status !== 'REJECTED'"
              variant="danger"
              size="sm"
              @click="promptStatusChange('REJECTED')"
            >
              <Ban class="w-4 h-4" />
              Tolak (Reject)
            </BaseButton>
          </template>

          <template v-else>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-500 bg-slate-100 rounded-lg border border-slate-200">
              <Lock class="w-3.5 h-3.5 text-slate-400" />
              Status Terkunci (Peran: {{ authStore.user?.roles?.[0] || 'Operator' }})
            </span>
          </template>

          <BaseButton
            variant="secondary"
            size="sm"
            :loading="loading"
            @click="loadDetail"
          >
            <RefreshCw class="w-3.5 h-3.5" />
          </BaseButton>
        </div>
      </div>

      <!-- State: Loading or Error -->
      <BaseCard v-if="loading && !app">
        <LoadingState message="Memuat rincian aplikasi..." />
      </BaseCard>

      <BaseCard v-else-if="error && !app">
        <ErrorState
          :message="error"
          @retry="loadDetail"
        />
      </BaseCard>

      <template v-else-if="app">
        <!-- Application Meta Details -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <BaseCard title="Metadata Kredensial OAuth">
            <dl class="divide-y divide-slate-100 text-xs">
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Nama Aplikasi
                </dt>
                <dd class="text-slate-900 font-semibold">
                  {{ app.appName }}
                </dd>
              </div>
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Instansi / Desa
                </dt>
                <dd class="text-slate-900 font-semibold">
                  {{ app.organization || '-' }}
                </dd>
              </div>
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Client ID
                </dt>
                <dd class="text-slate-900 font-mono font-semibold bg-slate-100 px-2 py-0.5 rounded">
                  {{ app.clientId }}
                </dd>
              </div>
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Prefix Secret Tersimpan
                </dt>
                <dd class="text-slate-700 font-mono">
                  {{ app.secretPrefix }}
                </dd>
              </div>
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Rate Limit
                </dt>
                <dd class="text-slate-900 font-semibold">
                  {{ app.rateLimitPerMinute }} req/menit
                </dd>
              </div>
              <div class="py-2.5 flex justify-between">
                <dt class="text-slate-500 font-medium">
                  Waktu Pendaftaran
                </dt>
                <dd class="text-slate-700">
                  {{ new Date(app.createdAt).toLocaleString('id-ID') }}
                </dd>
              </div>
            </dl>
          </BaseCard>

          <BaseCard title="Cakupan Izin & Scope (ClientAppScope)">
            <template #actions>
              <BaseButton
                variant="outline"
                size="sm"
                @click="openScopesModal"
              >
                <KeyRound class="w-3.5 h-3.5 mr-1 text-blue-600" />
                Atur Hak Akses API
              </BaseButton>
            </template>

            <div class="space-y-3">
              <p class="text-xs text-slate-500">
                Pilih API mana saja yang diizinkan untuk dipanggil oleh aplikasi ini:
              </p>

              <!-- List of Authorized APIs -->
              <div
                v-if="app.scopes && app.scopes.length > 0"
                class="space-y-2"
              >
                <div
                  v-for="api in apiCatalog.filter((item) => app?.scopes?.some((s: any) => (typeof s === 'string' ? s === item.scope : s.permission?.code === item.scope)))"
                  :key="api.id"
                  class="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 font-mono">
                      {{ api.method }}
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-slate-800 truncate">
                        {{ api.name }}
                      </div>
                      <div class="text-[11px] font-mono text-slate-500 truncate">
                        {{ api.path }}
                      </div>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                    {{ api.scope }}
                  </span>
                </div>
              </div>
              <p
                v-else
                class="text-xs text-slate-400 italic p-3 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-center"
              >
                Belum ada hak akses API yang diberikan. Klik tombol "Atur Hak Akses API" di atas untuk memilih API.
              </p>

              <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div class="flex items-center gap-1.5">
                  <Shield class="w-3.5 h-3.5 text-blue-600" />
                  <span>Otorisasi diverifikasi oleh ScopesGuard pada setiap pemanggilan API.</span>
                </div>
                <span class="text-[11px] font-bold text-blue-700">
                  {{ app.scopes?.length || 0 }} Scope Aktif
                </span>
              </div>
            </div>
          </BaseCard>
        </div>

        <!-- Section: IP Whitelists -->
        <BaseCard title="Daftar Putih Alamat IP (IP Whitelist)">
          <template #actions>
            <BaseButton
              variant="primary"
              size="sm"
              @click="showAddIpModal = true"
            >
              <Plus class="w-4 h-4" />
              Tambah IP
            </BaseButton>
          </template>

          <div
            v-if="app.ipWhitelists && app.ipWhitelists.length > 0"
            class="overflow-x-auto rounded-lg border border-slate-200"
          >
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600">
                <tr>
                  <th class="px-4 py-2.5">
                    Alamat IP (IPv4 / IPv6 / CIDR)
                  </th>
                  <th class="px-4 py-2.5">
                    Keterangan
                  </th>
                  <th class="px-4 py-2.5">
                    Tanggal Ditambahkan
                  </th>
                  <th class="px-4 py-2.5 text-right w-24">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr
                  v-for="ip in app.ipWhitelists"
                  :key="ip.id"
                  class="hover:bg-slate-50/70"
                >
                  <td class="px-4 py-2.5 font-mono font-semibold text-slate-900">
                    {{ ip.ipAddress }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-600">
                    {{ ip.description || '-' }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-500">
                    {{ new Date(ip.createdAt).toLocaleDateString('id-ID') }}
                  </td>
                  <td class="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      class="p-1 text-slate-400 hover:text-blue-600 rounded transition cursor-pointer"
                      title="Edit Alamat IP"
                      @click="openEditIpModal(ip)"
                    >
                      <Pencil class="w-3.5 h-3.5 inline" />
                    </button>
                    <button
                      type="button"
                      class="p-1 text-slate-400 hover:text-red-600 rounded transition cursor-pointer"
                      title="Hapus Alamat IP"
                      @click="handleDeleteIp(ip.id, ip.ipAddress)"
                    >
                      <Trash2 class="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            v-else
            class="text-center py-6 text-xs text-slate-400"
          >
            Belum ada IP yang didaftarkan. Aplikasi tidak akan dapat menukarkan token OAuth sebelum minimal satu IP whitelist ditambahkan!
          </div>
        </BaseCard>

        <!-- Section: Village Access Codes -->
        <BaseCard :title="app.villageAccess?.length ? `Otorisasi Akses Kode Desa (${app.villageAccess.length} Desa Terdaftar)` : 'Otorisasi Akses Kode Desa (Village Access Restriction)'">
          <template #actions>
            <BaseButton
              variant="primary"
              size="sm"
              @click="openVillageModal"
            >
              <SlidersHorizontal class="w-3.5 h-3.5" />
              Atur / Edit Otorisasi Desa
            </BaseButton>
          </template>

          <div
            v-if="app.villageAccess && app.villageAccess.length > 0"
            class="space-y-3"
          >
            <!-- Filter Bar -->
            <div class="flex flex-col sm:flex-row gap-2">
              <div class="relative flex-1">
                <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="villageSearch"
                  type="text"
                  placeholder="Cari kode / nama desa / kecamatan..."
                  class="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
                <button
                  v-if="villageSearch"
                  type="button"
                  class="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  @click="villageSearch = ''"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>
              <select
                v-model="villageKecFilter"
                class="sm:w-56 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white uppercase"
              >
                <option value="">
                  Semua Kecamatan
                </option>
                <option
                  v-for="kec in kecamatanOptions"
                  :key="kec"
                  :value="kec"
                >
                  {{ kec }}
                </option>
              </select>
              <button
                v-if="hasVillageFilter"
                type="button"
                class="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg text-slate-600 bg-white hover:bg-slate-100 border border-slate-300 cursor-pointer"
                @click="resetVillageFilter"
              >
                <X class="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
            <p class="text-[11px] text-slate-500">
              Menampilkan <span class="font-bold text-slate-800">{{ filteredVillageAccess.length }}</span>
              dari <span class="font-bold text-slate-800">{{ app.villageAccess.length }}</span> desa
            </p>

          <div
            class="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-slate-200"
          >
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600 sticky top-0">
                <tr>
                  <th class="px-4 py-2.5 w-36">
                    Kode Desa Terotorisasi
                  </th>
                  <th class="px-4 py-2.5">
                    Kecamatan
                  </th>
                  <th class="px-4 py-2.5">
                    Nama Desa
                  </th>                  
                  <th class="px-4 py-2.5">
                    Keterangan Akses
                  </th>
                  <th class="px-4 py-2.5 w-36">
                    Tanggal Otorisasi
                  </th>
                  <th class="px-4 py-2.5 w-20 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr
                  v-for="v in filteredVillageAccess"
                  :key="v.id"
                  class="hover:bg-slate-50/70 transition-colors"
                >
                  <td class="px-4 py-2.5 font-mono font-bold text-blue-700 bg-blue-50/40">
                    {{ v.kdDesa }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-700 uppercase">
                    {{ getDesaInfo(v.kdDesa)?.namaKecamatan || '-' }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-900 font-semibold uppercase">
                    {{ getDesaInfo(v.kdDesa)?.namaDesa || '-' }}
                  </td>                  
                  <td class="px-4 py-2.5 text-slate-700">
                    Aplikasi berwenang membaca data desa ini
                  </td>
                  <td class="px-4 py-2.5 text-slate-500 font-mono text-[11px]">
                    {{ new Date(v.createdAt).toLocaleDateString('id-ID') }}
                  </td>
                  <td class="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      class="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      title="Cabut Otorisasi Desa Ini"
                      @click="promptDeleteVillage(v.kdDesa)"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
                <tr v-if="filteredVillageAccess.length === 0">
                  <td
                    colspan="6"
                    class="px-4 py-6 text-center text-slate-400"
                  >
                    Tidak ada desa yang cocok dengan pencarian/filter.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          </div>
          <div
            v-else
            class="text-center py-6 text-xs text-slate-400"
          >
            Belum ada batasan kode desa. Klik tombol "Atur / Edit Otorisasi Desa" di atas untuk memilih desa yang diizinkan.
          </div>
        </BaseCard>
      </template>
    </div>

    <!-- MODAL CONFIRM STATUS CHANGE -->
    <ConfirmModal
      :open="showStatusConfirm"
      :title="`Ubah Status ke ${targetStatus}?`"
      :message="targetStatus === 'APPROVED' ? 'Aplikasi yang disetujui akan diizinkan menerbitkan token OAuth 2.0.' : 'Aplikasi yang ditangguhkan/ditolak tidak dapat menerbitkan token baru.'"
      :confirm-text="`Ya, Jadikan ${targetStatus}`"
      :variant="targetStatus === 'APPROVED' ? 'primary' : 'danger'"
      :loading="statusUpdating"
      @update:open="showStatusConfirm = $event"
      @confirm="confirmStatusChange"
    />

    <!-- MODAL TAMBAH IP WHITELIST -->
    <BaseModal
      :open="showAddIpModal"
      title="Tambah Alamat IP ke Whitelist"
      subtitle="Hanya request dari IP ini yang diizinkan menerbitkan token"
      size="md"
      @update:open="showAddIpModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleAddIp"
      >
        <div
          v-if="ipError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ ipError }}
        </div>
        <BaseInput
          v-model="newIp"
          label="Alamat IP (IPv4 / IPv6)"
          placeholder="contoh: 192.168.1.100 atau 127.0.0.1"
          required
        />
        <BaseInput
          v-model="newIpDesc"
          label="Keterangan / Deskripsi Server"
          placeholder="contoh: Server Produksi Diskominfo"
        />
        <div class="pt-2 flex justify-end gap-2 border-t border-slate-100">
          <BaseButton
            variant="secondary"
            size="sm"
            type="button"
            @click="showAddIpModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            type="submit"
            :loading="ipSubmitting"
          >
            Simpan IP
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL EDIT IP WHITELIST -->
    <BaseModal
      v-model:open="showEditIpModal"
      title="Edit Alamat IP Whitelist"
      subtitle="Perbarui alamat IP atau keterangan server aplikasi"
      size="md"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleEditIpSubmit"
      >
        <div
          v-if="editIpError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ editIpError }}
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
          placeholder="contoh: Server Produksi Diskominfo"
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
            :loading="editIpSubmitting"
          >
            Simpan Perubahan
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL ATUR & EDIT KODE DESA -->
    <BaseModal
      :open="showVillageModal"
      title="Atur & Edit Otorisasi Akses Desa"
      subtitle="Centang desa yang boleh diakses oleh aplikasi ini, atau uncentang untuk mencabut izinnya di database MySQL"
      size="xl"
      @update:open="showVillageModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleSaveVillages"
      >
        <div
          v-if="villageError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ villageError }}
        </div>

        <VillageSelector
          v-model="selectedVillageCodes"
          max-height="max-h-72"
        />

        <div class="pt-3 flex justify-between items-center border-t border-slate-100">
          <p class="text-xs text-slate-500">
            Terpilih: <span class="font-bold text-slate-800">{{ selectedVillageCodes.length }}</span> desa
          </p>
          <div class="flex gap-2">
            <BaseButton
              variant="secondary"
              size="sm"
              type="button"
              @click="showVillageModal = false"
            >
              Batal
            </BaseButton>
            <BaseButton
              variant="primary"
              size="sm"
              type="submit"
              :loading="villageSubmitting"
            >
              Simpan Perubahan ({{ selectedVillageCodes.length }} Desa)
            </BaseButton>
          </div>
        </div>
      </form>
    </BaseModal>

    <!-- MODAL KONFIRMASI CABUT OTORISASI SATU DESA -->
    <ConfirmModal
      :open="showDeleteVillageConfirm"
      title="Cabut Otorisasi Desa"
      :message="`Apakah Anda yakin ingin mencabut izin akses kode desa '${villageToDelete}' dari aplikasi ini?`"
      confirm-text="Ya, Cabut Otorisasi"
      variant="danger"
      :loading="deletingVillage"
      @update:open="showDeleteVillageConfirm = $event"
      @confirm="confirmDeleteVillage"
    />

    <!-- ========================================================= -->
    <!-- MODAL: ATUR HAK AKSES API & SCOPES -->
    <!-- ========================================================= -->
    <BaseModal
      v-model:open="showScopesModal"
      title="Atur Hak Akses API Aplikasi"
      :subtitle="`Pilih endpoint API mana saja yang diizinkan untuk dipanggil oleh ${app?.appName || 'aplikasi ini'}`"
      size="lg"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleSaveScopes"
      >
        <div class="flex items-center justify-between border-b border-slate-200 pb-2">
          <div>
            <div class="flex items-center gap-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-800">
                Daftar API Gateway Konawe Selatan:
              </h4>
              <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                Swagger OpenAPI Live
              </span>
            </div>
            <p class="text-[11px] text-slate-500">
              Centang API yang boleh dipanggil menggunakan access token aplikasi ini.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              @click="selectAllScopes"
            >
              <CheckSquare class="w-3.5 h-3.5" />
              Pilih Semua API
            </button>
            <span class="text-slate-300">|</span>
            <button
              type="button"
              class="text-[11px] font-semibold text-slate-500 hover:text-slate-700 flex items-center gap-1 cursor-pointer"
              @click="deselectAllScopes"
            >
              <Square class="w-3.5 h-3.5" />
              Batal Semua
            </button>
          </div>
        </div>

        <!-- Checklist of Available APIs -->
        <div class="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          <label
            v-for="api in apiCatalog"
            :key="api.id"
            class="flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none"
            :class="
              selectedScopes.includes(api.scope)
                ? 'bg-blue-50/70 border-blue-300 shadow-2xs'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            "
          >
            <input
              v-model="selectedScopes"
              type="checkbox"
              :value="api.scope"
              class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4 mt-0.5"
            >
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-100 text-blue-700">
                    {{ api.method }}
                  </span>
                  <span class="text-xs font-bold text-slate-900">
                    {{ api.name }}
                  </span>
                </div>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                  {{ api.scope }}
                </span>
              </div>
              <p class="text-xs font-mono text-slate-600 bg-slate-100/60 px-2 py-0.5 rounded inline-block">
                {{ api.path }}
              </p>
              <p class="text-[11px] text-slate-500">
                {{ api.description }}
              </p>
            </div>
          </label>
        </div>

        <div class="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
          <BaseButton
            type="button"
            variant="outline"
            size="sm"
            @click="showScopesModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="primary"
            size="sm"
            :loading="scopesSubmitting"
          >
            Simpan Hak Akses API
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </DashboardLayout>
</template>
