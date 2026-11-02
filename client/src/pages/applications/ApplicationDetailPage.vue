<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import LoadingState from '@/components/common/LoadingState.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import applicationsService from '@/services/applications.service';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import type { ClientApplication } from '@/types/application.types';
import {
  ArrowLeft,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertOctagon,
  Ban,
  Shield,
  Lock,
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

// Add Village Access Modal
const showAddVillageModal = ref(false);
const newVillageCode = ref('');
const villageSubmitting = ref(false);
const villageError = ref<string | null>(null);

async function loadDetail() {
  loading.value = true;
  error.value = null;
  try {
    const res = await applicationsService.getApplicationById(appId);
    app.value = res.data;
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

async function handleAddVillage() {
  villageError.value = null;
  const code = newVillageCode.value.trim();

  if (!code) {
    villageError.value = 'Kode desa wajib diisi.';
    return;
  }

  if (code.length < 3) {
    villageError.value = 'Kode desa harus minimal 3 karakter (contoh: 01.2003).';
    return;
  }

  villageSubmitting.value = true;
  try {
    await applicationsService.addVillageAccess(appId, code);
    notification.success(
      'Otorisasi Desa Ditambahkan',
      `Kode desa ${code} berhasil diotorisasi untuk aplikasi ini.`,
    );
    newVillageCode.value = '';
    showAddVillageModal.value = false;
    await loadDetail();
  } catch (err: any) {
    villageError.value = err?.message || 'Gagal menambahkan otorisasi desa.';
  } finally {
    villageSubmitting.value = false;
  }
}

onMounted(() => {
  loadDetail();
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
          <!-- SUPER_ADMIN Action Buttons -->
          <template v-if="authStore.isSuperAdmin">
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
                  {{ app.secretPrefix }}••••••••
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
            <div class="space-y-3">
              <p class="text-xs text-slate-500">
                Scope izin yang diberikan kepada aplikasi untuk memanggil endpoint API Gateway:
              </p>
              <div
                v-if="app.scopes && app.scopes.length > 0"
                class="flex flex-wrap gap-2"
              >
                <span
                  v-for="s in app.scopes"
                  :key="s.id"
                  class="px-2.5 py-1 rounded-md text-xs font-mono font-medium bg-blue-50 text-blue-700 border border-blue-200"
                >
                  {{ s.permission?.code || `Permission #${s.permissionId}` }}
                </span>
              </div>
              <p
                v-else
                class="text-xs text-slate-400 italic"
              >
                Belum ada scope khusus yang diberikan.
              </p>

              <div class="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs text-slate-500">
                <Shield class="w-3.5 h-3.5 text-slate-400" />
                <span>Otorisasi diverifikasi oleh ScopesGuard pada setiap pemanggilan API.</span>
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
        <BaseCard title="Otorisasi Akses Kode Desa (Village Access Restriction)">
          <template #actions>
            <BaseButton
              variant="primary"
              size="sm"
              @click="showAddVillageModal = true"
            >
              <Plus class="w-4 h-4" />
              Tambah Desa
            </BaseButton>
          </template>

          <div
            v-if="app.villageAccess && app.villageAccess.length > 0"
            class="overflow-x-auto rounded-lg border border-slate-200"
          >
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600">
                <tr>
                  <th class="px-4 py-2.5 w-44">
                    Kode Desa Terotorisasi
                  </th>
                  <th class="px-4 py-2.5">
                    Keterangan Akses
                  </th>
                  <th class="px-4 py-2.5">
                    Tanggal Otorisasi
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr
                  v-for="v in app.villageAccess"
                  :key="v.id"
                  class="hover:bg-slate-50/70"
                >
                  <td class="px-4 py-2.5 font-mono font-bold text-blue-700 bg-blue-50/50">
                    {{ v.kdDesa }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-700">
                    Aplikasi berwenang membaca data desa ini
                  </td>
                  <td class="px-4 py-2.5 text-slate-500">
                    {{ new Date(v.createdAt).toLocaleDateString('id-ID') }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            v-else
            class="text-center py-6 text-xs text-slate-400"
          >
            Belum ada batasan kode desa. (Aplikasi default tidak memiliki akses ke data desa privat).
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

    <!-- MODAL TAMBAH KODE DESA -->
    <BaseModal
      :open="showAddVillageModal"
      title="Tambah Otorisasi Kode Desa"
      subtitle="Format kode desa dengan atau tanpa titik akan dinormalisasi secara otomatis"
      size="md"
      @update:open="showAddVillageModal = $event"
    >
      <form
        class="space-y-4"
        @submit.prevent="handleAddVillage"
      >
        <div
          v-if="villageError"
          class="p-2.5 bg-red-50 text-red-700 text-xs rounded border border-red-200"
        >
          {{ villageError }}
        </div>
        <BaseInput
          v-model="newVillageCode"
          label="Kode Desa (SISKEUDES 2025)"
          placeholder="contoh: 01.2003"
          hint="Gunakan format string kode desa (contoh: 01.2003 untuk Desa Lapoa)"
          required
        />
        <div class="pt-2 flex justify-end gap-2 border-t border-slate-100">
          <BaseButton
            variant="secondary"
            size="sm"
            type="button"
            @click="showAddVillageModal = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            type="submit"
            :loading="villageSubmitting"
          >
            Simpan Otorisasi Desa
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </DashboardLayout>
</template>
