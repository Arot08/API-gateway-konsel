<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import LoadingState from '@/components/common/LoadingState.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import healthService from '@/services/health.service';
import applicationsService from '@/services/applications.service';
import siskeudesService from '@/services/siskeudes.service';
import { useAuthStore } from '@/stores/auth.store';
import type { SystemHealthResponse } from '@/types/health.types';
import {
  Layers,
  Database,
  ShieldCheck,
  Server,
  ArrowRight,
  RefreshCw,
  Clock,
  CheckCircle,
  FolderTree,
} from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();

const loading = ref(true);
const error = ref<string | null>(null);
const health = ref<SystemHealthResponse | null>(null);
const totalApps = ref<number | null>(null);
const totalKecamatan = ref<number | null>(null);

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const parts = [];
  if (d > 0) parts.push(`${d}h`);
  if (h > 0) parts.push(`${h}j`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}d`);
  return parts.join(' ');
}

async function fetchDashboardData() {
  loading.value = true;
  error.value = null;

  try {
    // 1. Ambil health status sistem
    const healthRes = await healthService.getHealth();
    health.value = healthRes;

    // 2. Jika user terautentikasi, coba ambil hitungan aplikasi & kecamatan
    if (authStore.isAuthenticated) {
      try {
        const appsRes = await applicationsService.getApplications();
        if (Array.isArray(appsRes.data)) {
          totalApps.value = appsRes.data.length;
        }
      } catch {
        // Abaikan jika user bukan superadmin
      }

      try {
        const kecRes = await siskeudesService.getKecamatan();
        if (typeof kecRes.total === 'number') {
          totalKecamatan.value = kecRes.total;
        }
      } catch {
        // Abaikan jika scope belum diset
      }
    }
  } catch (err: any) {
    error.value = err?.message || 'Gagal memuat status kesehatan sistem gateway.';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchDashboardData();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <!-- Welcome Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">
              Kabupaten Konawe Selatan
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
              Tahun Anggaran 2025
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard Utama API Gateway
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitoring operasional integrasi aplikasi desa dan ketersediaan layanan data SISKEUDES.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="fetchDashboardData"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Perbarui Status
          </BaseButton>
        </div>
      </div>

      <!-- State: Loading or Error -->
      <BaseCard v-if="loading && !health">
        <LoadingState message="Memeriksa status gateway dan database..." />
      </BaseCard>

      <BaseCard v-else-if="error && !health">
        <ErrorState
          :message="error"
          @retry="fetchDashboardData"
        />
      </BaseCard>

      <template v-else>
        <!-- System Health Highlights -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- Gateway Status -->
          <div class="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Status Gateway</span>
              <BaseBadge
                :variant="health?.status || 'UP'"
                with-dot
              >
                {{ health?.status || 'UP' }}
              </BaseBadge>
            </div>
            <div class="mt-3 flex items-center gap-2 text-slate-900">
              <Server class="w-5 h-5 text-blue-600" />
              <span class="text-lg font-bold">NestJS Core</span>
            </div>
            <p class="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
              <Clock class="w-3 h-3" />
              Uptime: {{ health?.gateway?.uptimeSeconds ? formatUptime(health.gateway.uptimeSeconds) : '-' }}
            </p>
          </div>

          <!-- SQL Server SISKEUDES 2025 -->
          <div class="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">SQL Server</span>
              <BaseBadge
                :variant="health?.databases?.sqlServer?.isConnected ? 'UP' : 'DOWN'"
                with-dot
              >
                {{ health?.databases?.sqlServer?.isConnected ? 'TERHUBUNG' : 'TERPUTUS' }}
              </BaseBadge>
            </div>
            <div class="mt-3 flex items-center gap-2 text-slate-900">
              <Database class="w-5 h-5 text-indigo-600" />
              <span class="text-lg font-bold">SISKEUDES 2025</span>
            </div>
            <p class="text-[11px] text-slate-400 mt-2">
              Instance: MSSQLSERVER01 (Port 4681)
            </p>
          </div>

          <!-- MySQL Operational DB -->
          <div class="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Prisma MySQL</span>
              <BaseBadge
                :variant="health?.databases?.mysql?.isConnected ? 'UP' : 'DOWN'"
                with-dot
              >
                {{ health?.databases?.mysql?.isConnected ? 'TERHUBUNG' : 'TERPUTUS' }}
              </BaseBadge>
            </div>
            <div class="mt-3 flex items-center gap-2 text-slate-900">
              <ShieldCheck class="w-5 h-5 text-emerald-600" />
              <span class="text-lg font-bold">Database OAuth</span>
            </div>
            <p class="text-[11px] text-slate-400 mt-2">
              Identity, Apps & Token Store
            </p>
          </div>

          <!-- Registered Apps -->
          <div class="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Aplikasi Terdaftar</span>
              <span class="text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                Portal
              </span>
            </div>
            <div class="mt-3 flex items-center gap-2 text-slate-900">
              <Layers class="w-5 h-5 text-amber-600" />
              <span class="text-lg font-bold">
                {{ totalApps !== null ? `${totalApps} Aplikasi` : 'Tersedia di Menu' }}
              </span>
            </div>
            <p class="text-[11px] text-slate-400 mt-2">
              Otorisasi & Whitelist Aplikasi
            </p>
          </div>
        </div>

        <!-- Section: Quick Navigation Cards -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <!-- Card 1: SISKEUDES Data -->
          <BaseCard
            title="Eksplorasi SISKEUDES 2025"
            subtitle="Data master 25 kecamatan & 336 desa"
          >
            <p class="text-xs text-slate-600 leading-relaxed mb-4">
              Akses langsung ke database SISKEUDES Tahun Anggaran 2025 untuk melihat daftar desa, kode wilayah, dan profil aparatur desa.
            </p>
            <BaseButton
              variant="outline"
              size="sm"
              class="w-full justify-between"
              @click="router.push('/siskeudes')"
            >
              <span>Buka Data Siskeudes</span>
              <ArrowRight class="w-4 h-4" />
            </BaseButton>
          </BaseCard>

          <!-- Card 2: Applications & Whitelist -->
          <BaseCard
            title="Manajemen Aplikasi & IP"
            subtitle="Persetujuan dan pembatasan hak akses"
          >
            <p class="text-xs text-slate-600 leading-relaxed mb-4">
              Kelola status persetujuan aplikasi pihak ketiga, penambahan IP Whitelist, dan pembatasan wewenang akses kode desa.
            </p>
            <BaseButton
              variant="outline"
              size="sm"
              class="w-full justify-between"
              @click="router.push('/applications')"
            >
              <span>Kelola Aplikasi</span>
              <ArrowRight class="w-4 h-4" />
            </BaseButton>
          </BaseCard>

          <!-- Card 3: OAuth Credentials -->
          <BaseCard
            title="Kredensial & OAuth 2.0"
            subtitle="Client ID dan otorisasi token standar RFC 6749"
          >
            <p class="text-xs text-slate-600 leading-relaxed mb-4">
              Pantau kredensial Client ID, konfigurasi scope izin, dan masa berlaku token untuk integrasi aplikasi desa.
            </p>
            <BaseButton
              variant="outline"
              size="sm"
              class="w-full justify-between"
              @click="router.push('/credentials')"
            >
              <span>Buka Kredensial</span>
              <ArrowRight class="w-4 h-4" />
            </BaseButton>
          </BaseCard>
        </div>

        <!-- Section: Operational Notes -->
        <BaseCard title="Informasi Konfigurasi & Kebijakan Keamanan">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <h4 class="font-semibold text-slate-800 flex items-center gap-1.5 mb-1.5">
                <CheckCircle class="w-4 h-4 text-emerald-600" />
                Validasi Whitelist Keamanan
              </h4>
              <p class="text-slate-600 leading-relaxed">
                Setiap penerbitan access token pada endpoint <code class="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[11px]">/api/v1/oauth/token</code> mewajibkan verifikasi IP address pengirim sesuai daftar whitelist yang disetujui.
              </p>
            </div>

            <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <h4 class="font-semibold text-slate-800 flex items-center gap-1.5 mb-1.5">
                <FolderTree class="w-4 h-4 text-blue-600" />
                Format Wilayah SISKEUDES
              </h4>
              <p class="text-slate-600 leading-relaxed">
                Kode kecamatan 2 digit (<code class="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[11px]">01</code>) dan kode desa (<code class="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[11px]">01.2003</code>) dijaga konsistensinya sebagai tipe data string tanpa penghilangan digit.
              </p>
            </div>
          </div>
        </BaseCard>
      </template>
    </div>
  </DashboardLayout>
</template>
