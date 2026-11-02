<script setup lang="ts">
import { ref, onMounted } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import LoadingState from '@/components/common/LoadingState.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import healthService from '@/services/health.service';
import type { DbHealthResponse } from '@/types/health.types';
import { Database, Server, RefreshCw } from 'lucide-vue-next';

const loading = ref(true);
const error = ref<string | null>(null);
const dbHealth = ref<DbHealthResponse | null>(null);

async function checkHealth() {
  loading.value = true;
  error.value = null;
  try {
    const res = await healthService.getDbHealth();
    dbHealth.value = res;
  } catch (err: any) {
    error.value = err?.message || 'Gagal mengambil metrik koneksi database.';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  checkHealth();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">
              Observabilitas Sistem
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Monitoring Layanan & Konektivitas Database
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pemeriksaan latensi pool koneksi SQL Server SISKEUDES dan MySQL Identity Gateway.
          </p>
        </div>

        <div>
          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="checkHealth"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Uji Latensi Ulang
          </BaseButton>
        </div>
      </div>

      <!-- State: Loading or Error -->
      <BaseCard v-if="loading && !dbHealth">
        <LoadingState message="Menguji respons latensi database..." />
      </BaseCard>

      <BaseCard v-else-if="error && !dbHealth">
        <ErrorState
          :message="error"
          @retry="checkHealth"
        />
      </BaseCard>

      <template v-else>
        <!-- Database Connectivity Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <!-- SQL Server -->
          <BaseCard
            title="Microsoft SQL Server — SISKEUDES 2025"
            subtitle="Basis data utama Sistem Keuangan Desa Kab. Konawe Selatan"
          >
            <div class="space-y-4">
              <div class="flex items-center justify-between p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div class="flex items-center gap-3">
                  <Database class="w-5 h-5 text-indigo-600" />
                  <div>
                    <span class="text-xs font-semibold text-slate-900 block">Konektivitas Pool</span>
                    <span class="text-[11px] text-slate-500 font-mono">Instance: MSSQLSERVER01</span>
                  </div>
                </div>
                <BaseBadge
                  :variant="dbHealth?.sqlServer?.isConnected ? 'UP' : 'DOWN'"
                  with-dot
                >
                  {{ dbHealth?.sqlServer?.isConnected ? 'ONLINE' : 'OFFLINE' }}
                </BaseBadge>
              </div>

              <div class="grid grid-cols-2 gap-3 text-xs">
                <div class="p-3 rounded-lg border border-slate-200">
                  <span class="text-slate-500 block text-[11px]">Latensi Query</span>
                  <span class="text-base font-bold text-slate-900 font-mono">
                    {{ dbHealth?.sqlServer?.latencyMs !== undefined ? `${dbHealth.sqlServer.latencyMs} ms` : '-' }}
                  </span>
                </div>
                <div class="p-3 rounded-lg border border-slate-200">
                  <span class="text-slate-500 block text-[11px]">Database Target</span>
                  <span class="text-xs font-bold text-slate-900 font-mono truncate block">
                    konseldatabase20241
                  </span>
                </div>
              </div>

              <p
                v-if="dbHealth?.sqlServer?.error"
                class="text-xs text-red-600 font-mono p-2 bg-red-50 rounded border border-red-200"
              >
                {{ dbHealth.sqlServer.error }}
              </p>
            </div>
          </BaseCard>

          <!-- MySQL Prisma -->
          <BaseCard
            title="MySQL — Database Operasional & Identitas"
            subtitle="Penyimpanan kredensial OAuth, IP Whitelist, dan token sesi"
          >
            <div class="space-y-4">
              <div class="flex items-center justify-between p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div class="flex items-center gap-3">
                  <Server class="w-5 h-5 text-emerald-600" />
                  <div>
                    <span class="text-xs font-semibold text-slate-900 block">Konektivitas Prisma</span>
                    <span class="text-[11px] text-slate-500 font-mono">Port: 3306 (api_siskeudes)</span>
                  </div>
                </div>
                <BaseBadge
                  :variant="dbHealth?.mysql?.isConnected ? 'UP' : 'DOWN'"
                  with-dot
                >
                  {{ dbHealth?.mysql?.isConnected ? 'ONLINE' : 'OFFLINE' }}
                </BaseBadge>
              </div>

              <div class="grid grid-cols-2 gap-3 text-xs">
                <div class="p-3 rounded-lg border border-slate-200">
                  <span class="text-slate-500 block text-[11px]">Latensi Query</span>
                  <span class="text-base font-bold text-slate-900 font-mono">
                    {{ dbHealth?.mysql?.latencyMs !== undefined ? `${dbHealth.mysql.latencyMs} ms` : '-' }}
                  </span>
                </div>
                <div class="p-3 rounded-lg border border-slate-200">
                  <span class="text-slate-500 block text-[11px]">Status Client</span>
                  <span class="text-xs font-bold text-slate-900 truncate block">
                    Prisma 7 MariaDB Adapter
                  </span>
                </div>
              </div>

              <p
                v-if="dbHealth?.mysql?.error"
                class="text-xs text-red-600 font-mono p-2 bg-red-50 rounded border border-red-200"
              >
                {{ dbHealth.mysql.error }}
              </p>
            </div>
          </BaseCard>
        </div>

        <!-- Note on Request Traffic Metrics -->
        <BaseCard title="Statistik Metrik Permintaan API">
          <div class="p-4 rounded-lg bg-slate-50 border border-slate-200/90 text-xs text-slate-600 leading-relaxed">
            <p class="font-semibold text-slate-800 mb-1">
              Status Ketersediaan Endpoint Metrik:
            </p>
            <p>
              Agregasi metrik per jam (Total Permintaan, Response Time, Grafik Trafik HTTP) saat ini sedang disiapkan pada backend NestJS. Indikator konektivitas pool di atas merupakan data langsung dari endpoint <code class="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">GET /health/db</code>.
            </p>
          </div>
        </BaseCard>
      </template>
    </div>
  </DashboardLayout>
</template>
