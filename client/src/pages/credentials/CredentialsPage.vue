<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import applicationsService from '@/services/applications.service';
import { useNotificationStore } from '@/stores/notification.store';
import type { ClientApplication } from '@/types/application.types';
import {
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  Copy,
  Check,
} from 'lucide-vue-next';

const router = useRouter();
const notification = useNotificationStore();

const applications = ref<ClientApplication[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const copiedClientId = ref<string | null>(null);
const copiedSecret = ref<string | null>(null);

// State toggle show/hide secret
const revealedSecrets = ref<Set<string>>(new Set());

const isAllRevealed = computed(() => {
  return applications.value.length > 0 && revealedSecrets.value.size === applications.value.length;
});

const columns: TableColumn[] = [
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'clientId', label: 'Client ID', width: '220px' },
  { key: 'clientSecret', label: 'Client Secret', width: '250px' },
  { key: 'scopes', label: 'Scopes Terdaftar' },
  { key: 'status', label: 'Status', width: '130px' },
  { key: 'actions', label: 'Aksi', width: '110px' },
];

function getSecretValue(item: any): string {
  return item.clientSecret || item.secretPrefix || '';
}

async function loadCredentials() {
  loading.value = true;
  error.value = null;
  try {
    const res = await applicationsService.getApplications();
    applications.value = res.data || [];
  } catch (err: any) {
    error.value = err?.message || 'Gagal memuat kredensial aplikasi.';
  } finally {
    loading.value = false;
  }
}

function copyClientId(clientId: string) {
  navigator.clipboard.writeText(clientId);
  copiedClientId.value = clientId;
  notification.success('Tersalin ke Clipboard', `Client ID '${clientId}' telah disalin.`);
  setTimeout(() => {
    copiedClientId.value = null;
  }, 2000);
}

function copySecret(item: any) {
  const secret = getSecretValue(item);
  navigator.clipboard.writeText(secret);
  copiedSecret.value = item.id;
  notification.success('Tersalin ke Clipboard', 'Client Secret utuh telah disalin.');
  setTimeout(() => {
    copiedSecret.value = null;
  }, 2000);
}

function toggleSecretVisibility(appId: string) {
  const next = new Set(revealedSecrets.value);
  if (next.has(appId)) {
    next.delete(appId);
  } else {
    next.add(appId);
  }
  revealedSecrets.value = next;
}

function toggleAllSecrets() {
  if (isAllRevealed.value) {
    revealedSecrets.value = new Set();
  } else {
    revealedSecrets.value = new Set(applications.value.map((a) => a.id));
  }
}

function isSecretRevealed(appId: string): boolean {
  return revealedSecrets.value.has(appId);
}

onMounted(() => {
  loadCredentials();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700">
              Autentikasi & OAuth 2.0
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Kredensial Aplikasi & Standar OAuth
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manajemen Client ID dan penukaran token JWT Bearer (RFC 6749 Client Credentials Grant).
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            v-if="applications.length > 0"
            variant="outline"
            size="sm"
            @click="toggleAllSecrets"
          >
            <EyeOff
              v-if="isAllRevealed"
              class="w-3.5 h-3.5 text-slate-600"
            />
            <Eye
              v-else
              class="w-3.5 h-3.5 text-slate-600"
            />
            {{ isAllRevealed ? 'Sembunyikan Semua Secret' : 'Tampilkan Semua Secret' }}
          </BaseButton>

          <BaseButton
            variant="outline"
            size="sm"
            :loading="loading"
            @click="loadCredentials"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
        </div>
      </div>

      <!-- Security Notice Card -->
      <div class="p-4 rounded-xl bg-amber-50 border border-amber-200/90 flex items-start gap-3">
        <AlertTriangle class="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div class="text-xs text-amber-800 space-y-1">
          <p class="font-bold">
            Standar Keamanan Rahasia Kredensial:
          </p>
          <p class="leading-relaxed">
            Client Secret tersimpan di database dan dapat dilihat oleh Super Admin melalui tombol toggle mata. Jangan membagikan Client Secret melalui saluran publik yang tidak terenkripsi.
          </p>
        </div>
      </div>

      <!-- Protocol Summary -->
      <BaseCard title="Ringkasan Protokol OAuth 2.0 Gateway">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <h4 class="font-semibold text-slate-900 mb-1">
              Grant Type
            </h4>
            <p class="text-slate-600 font-mono text-[11px]">
              client_credentials
            </p>
            <p class="text-[11px] text-slate-400 mt-1">
              Standar RFC 6749 penukaran ID & Secret
            </p>
          </div>

          <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <h4 class="font-semibold text-slate-900 mb-1">
              Token Endpoint
            </h4>
            <p class="text-slate-600 font-mono text-[11px]">
              POST /api/v1/oauth/token
            </p>
            <p class="text-[11px] text-slate-400 mt-1">
              Masa berlaku access token: 1 jam
            </p>
          </div>

          <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <h4 class="font-semibold text-slate-900 mb-1">
              Pengamanan IP
            </h4>
            <p class="text-slate-600 font-mono text-[11px]">
              IP Whitelist Mandatory
            </p>
            <p class="text-[11px] text-slate-400 mt-1">
              IP pengirim wajib terdaftar di whitelist
            </p>
          </div>
        </div>
      </BaseCard>

      <!-- Credentials Table -->
      <BaseCard
        title="Daftar Kredensial Aplikasi Terdaftar"
        no-padding
      >
        <DataTable
          :columns="columns"
          :items="applications"
          :loading="loading"
          :error="error"
          :page-size="10"
          empty-title="Belum Ada Kredensial"
          empty-description="Aplikasi terdaftar dengan kredensial akan muncul di sini."
          @retry="loadCredentials"
        >
          <!-- Cell: Client ID -->
          <template #cell(clientId)="{ value }">
            <div class="inline-flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded font-mono text-xs border border-slate-200/80">
              <span class="font-semibold text-slate-900">{{ value }}</span>
              <button
                type="button"
                class="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer p-0.5 rounded hover:bg-slate-200/50"
                title="Salin Client ID"
                @click.stop="copyClientId(value)"
              >
                <Check
                  v-if="copiedClientId === value"
                  class="w-3.5 h-3.5 text-emerald-600"
                />
                <Copy
                  v-else
                  class="w-3.5 h-3.5"
                />
              </button>
            </div>
          </template>

          <!-- Cell: Client Secret (dengan Toggle Mata & Tombol Salin) -->
          <template #cell(clientSecret)="{ item }">
            <div class="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2 py-1 rounded font-mono text-xs max-w-full">
              <!-- Masked atau Tampil Utuh Keseluruhan -->
              <span
                :class="[
                  'transition-all duration-150 truncate max-w-[170px]',
                  isSecretRevealed(item.id)
                    ? 'font-bold text-slate-800'
                    : 'text-slate-400 tracking-wider select-none'
                ]"
                :title="isSecretRevealed(item.id) ? getSecretValue(item) : 'Secret disamarkan'"
              >
                {{ isSecretRevealed(item.id) ? getSecretValue(item) : '••••••••••••••••••••••••' }}
              </span>

              <div class="flex items-center gap-1 ml-auto border-l border-slate-200 pl-1.5 shrink-0">
                <!-- Toggle Visibility Button -->
                <button
                  type="button"
                  class="text-slate-400 hover:text-slate-700 transition-colors p-0.5 rounded hover:bg-slate-200/60 cursor-pointer"
                  :title="isSecretRevealed(item.id) ? 'Sembunyikan Secret' : 'Tampilkan Secret Utuh'"
                  @click.stop="toggleSecretVisibility(item.id)"
                >
                  <EyeOff
                    v-if="isSecretRevealed(item.id)"
                    class="w-3.5 h-3.5 text-slate-600"
                  />
                  <Eye
                    v-else
                    class="w-3.5 h-3.5"
                  />
                </button>

                <!-- Copy Secret Button -->
                <button
                  type="button"
                  class="text-slate-400 hover:text-blue-600 transition-colors p-0.5 rounded hover:bg-slate-200/60 cursor-pointer"
                  title="Salin Client Secret Utuh"
                  @click.stop="copySecret(item)"
                >
                  <Check
                    v-if="copiedSecret === item.id"
                    class="w-3.5 h-3.5 text-emerald-600"
                  />
                  <Copy
                    v-else
                    class="w-3.5 h-3.5"
                  />
                </button>
              </div>
            </div>
          </template>

          <!-- Cell: Scopes -->
          <template #cell(scopes)="{ item }">
            <div
              v-if="item.scopes && item.scopes.length > 0"
              class="flex flex-wrap gap-1"
            >
              <span
                v-for="s in item.scopes"
                :key="s.id"
                class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200"
              >
                {{ s.permission?.code || `Scope #${s.permissionId}` }}
              </span>
            </div>
            <span
              v-else
              class="text-slate-400 italic text-xs"
            >-</span>
          </template>

          <!-- Cell: Status -->
          <template #cell(status)="{ value }">
            <BaseBadge
              :variant="value"
              with-dot
            >
              {{ value }}
            </BaseBadge>
          </template>

          <!-- Cell: Aksi (Detail) -->
          <template #cell(actions)="{ item }">
            <BaseButton
              variant="outline"
              size="sm"
              @click="router.push(`/applications/${item.id}`)"
            >
              <Eye class="w-3.5 h-3.5" />
              Detail
            </BaseButton>
          </template>
        </DataTable>
      </BaseCard>
    </div>
  </DashboardLayout>
</template>
