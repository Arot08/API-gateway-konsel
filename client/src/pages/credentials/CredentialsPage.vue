<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import applicationsService from '@/services/applications.service';
import { useAuthStore } from '@/stores/auth.store';
import { useNotificationStore } from '@/stores/notification.store';
import type { ClientApplication } from '@/types/application.types';
import {
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  Copy,
  Check,
  Loader2,
  RotateCcw,
} from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const notification = useNotificationStore();

function canRevealItem(item: Record<string, any>): boolean {
  return authStore.canAccessRecord('credentials', 'reveal', item);
}

function canRotateItem(item: Record<string, any>): boolean {
  return authStore.canAccessRecord('credentials', 'rotate', item);
}

const applications = ref<ClientApplication[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const copiedClientId = ref<string | null>(null);
const copiedSecret = ref<string | null>(null);

// State toggle show/hide secret + cache hasil dekripsi on-demand (hanya di memori sesi browser)
const revealedSecrets = ref<Set<string>>(new Set());
const decryptedSecretMap = ref<Record<string, string>>({});
const loadingSecretIds = ref<Set<string>>(new Set());
const rotatingSecretId = ref<string | null>(null);

const isAllRevealed = computed(() => {
  const revealable = applications.value.filter((a) => a.canRevealSecret !== false);
  return (
    revealable.length > 0 &&
    revealable.every((a) => revealedSecrets.value.has(a.id))
  );
});

const columns: TableColumn[] = [
  { key: 'appName', label: 'Nama Aplikasi' },
  { key: 'clientId', label: 'Client ID', width: '210px' },
  { key: 'clientSecret', label: 'Client Secret', width: '340px' },
  { key: 'scopes', label: 'Scopes Terdaftar' },
  { key: 'status', label: 'Status', width: '125px' },
  { key: 'actions', label: 'Aksi', width: '110px' },
];

function getRevealedSecretValue(item: Record<string, any>): string {
  return decryptedSecretMap.value[item.id] || item.clientSecret || '';
}

function getMaskedDisplay(item: Record<string, any>): string {
  return item.maskedSecret || `${item.secretPrefix || 'sec_'}••••••••••••••••••••••••`;
}

function formatScopeLabel(scope: any): string {
  if (typeof scope === 'string') return scope;
  return scope?.permission?.code || `Scope #${scope?.permissionId ?? '-'}`;
}

async function fetchDecryptedSecret(appId: string): Promise<string | null> {
  if (decryptedSecretMap.value[appId]) {
    return decryptedSecretMap.value[appId];
  }

  const nextLoading = new Set(loadingSecretIds.value);
  nextLoading.add(appId);
  loadingSecretIds.value = nextLoading;

  try {
    const res = await applicationsService.revealClientSecret(appId);
    const fullSecret = res.data?.clientSecret;
    if (fullSecret) {
      decryptedSecretMap.value = {
        ...decryptedSecretMap.value,
        [appId]: fullSecret,
      };
      return fullSecret;
    }
    return null;
  } catch (err: any) {
    notification.error(
      'Gagal Membuka Secret',
      err?.response?.data?.message ||
        err?.message ||
        'Hanya SUPER_ADMIN yang dapat membuka Client Secret utuh.',
    );
    return null;
  } finally {
    const doneLoading = new Set(loadingSecretIds.value);
    doneLoading.delete(appId);
    loadingSecretIds.value = doneLoading;
  }
}

async function loadCredentials() {
  loading.value = true;
  error.value = null;
  try {
    const res = await applicationsService.getApplications();
    applications.value = res.data || [];
    // Bersihkan tampilan secret saat reload agar selalu aman
    revealedSecrets.value = new Set();
    decryptedSecretMap.value = {};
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

async function copySecret(item: Record<string, any>) {
  const secret =
    getRevealedSecretValue(item) || (await fetchDecryptedSecret(item.id));
  if (!secret) return;

  await navigator.clipboard.writeText(secret);
  copiedSecret.value = item.id;
  notification.success('Tersalin ke Clipboard', 'Client Secret utuh telah disalin.');
  setTimeout(() => {
    copiedSecret.value = null;
  }, 2000);
}

async function toggleSecretVisibility(appId: string) {
  const next = new Set(revealedSecrets.value);
  if (next.has(appId)) {
    next.delete(appId);
    revealedSecrets.value = next;
    return;
  }

  const secret = await fetchDecryptedSecret(appId);
  if (secret) {
    next.add(appId);
    revealedSecrets.value = next;
  }
}

async function handleRotateSecret(item: Record<string, any>) {
  if (
    !confirm(
      `Rotasi Client Secret untuk '${item.appName}'? Secret lama akan segera tidak berlaku.`,
    )
  ) {
    return;
  }

  rotatingSecretId.value = item.id;
  try {
    const res = await applicationsService.rotateClientSecret(item.id);
    const newSecret = res.data?.clientSecret;
    if (newSecret) {
      decryptedSecretMap.value = {
        ...decryptedSecretMap.value,
        [item.id]: newSecret,
      };
      const next = new Set(revealedSecrets.value);
      next.add(item.id);
      revealedSecrets.value = next;

      // Perbarui status canRevealSecret & prefix di list lokal
      applications.value = applications.value.map((a) =>
        a.id === item.id
          ? {
              ...a,
              secretPrefix: res.data.secretPrefix,
              maskedSecret: `${res.data.secretPrefix}************************`,
              canRevealSecret: true,
            }
          : a,
      );
      notification.success(
        'Secret Berhasil Dirotasi',
        'Client Secret baru telah dibuat, dienkripsi AES-256-GCM, dan ditampilkan.',
      );
    }
  } catch (err: any) {
    notification.error(
      'Gagal Rotasi Secret',
      err?.response?.data?.message || err?.message || 'Tidak dapat merotasi Client Secret.',
    );
  } finally {
    rotatingSecretId.value = null;
  }
}

async function toggleAllSecrets() {
  if (isAllRevealed.value) {
    revealedSecrets.value = new Set();
    return;
  }

  const revealable = applications.value.filter((a) => a.canRevealSecret !== false);
  const next = new Set(revealedSecrets.value);
  await Promise.all(
    revealable.map(async (app) => {
      const secret = await fetchDecryptedSecret(app.id);
      if (secret) {
        next.add(app.id);
      }
    }),
  );
  revealedSecrets.value = next;
}

function isSecretRevealed(appId: string): boolean {
  return revealedSecrets.value.has(appId) && Boolean(decryptedSecretMap.value[appId]);
}

function isSecretLoading(appId: string): boolean {
  return loadingSecretIds.value.has(appId);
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
            Client Secret disimpan terenkripsi menggunakan <strong>AES-256-GCM</strong> di database dan hanya didekripsi secara <em>on-demand</em> oleh <strong>SUPER_ADMIN</strong> saat tombol mata/salin ditekan (tercatat di log audit). Jangan membagikan Client Secret melalui saluran publik yang tidak terenkripsi.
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

          <!-- Cell: Client Secret (Enkripsi AES-256-GCM dengan Reveal On-Demand, Salin & Rotasi) -->
          <template #cell(clientSecret)="{ item }">
            <div class="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 px-2 py-1 rounded font-mono text-xs max-w-full">
              <!-- Masked atau Tampil Utuh Keseluruhan -->
              <span
                :class="[
                  'transition-all duration-150',
                  isSecretRevealed(item.id)
                    ? 'font-bold text-slate-800 select-all break-all'
                    : 'text-slate-400 tracking-wider select-none truncate max-w-[190px]'
                ]"
                :title="isSecretRevealed(item.id) ? getRevealedSecretValue(item) : 'Secret terenkripsi (klik ikon mata untuk membuka)'"
              >
                {{ isSecretRevealed(item.id) ? getRevealedSecretValue(item) : getMaskedDisplay(item) }}
              </span>

              <div
                v-if="canRevealItem(item) || canRotateItem(item)"
                class="flex items-center gap-1 ml-auto border-l border-slate-200 pl-1.5 shrink-0"
              >
                <!-- Toggle Visibility Button (On-Demand Decrypt) -->
                <button
                  v-if="canRevealItem(item)"
                  type="button"
                  :disabled="isSecretLoading(item.id)"
                  class="text-slate-400 hover:text-slate-700 disabled:opacity-50 transition-colors p-0.5 rounded hover:bg-slate-200/60 cursor-pointer"
                  :title="isSecretRevealed(item.id) ? 'Sembunyikan Secret' : 'Dekripsi & Tampilkan Secret Utuh'"
                  @click.stop="toggleSecretVisibility(item.id)"
                >
                  <Loader2
                    v-if="isSecretLoading(item.id)"
                    class="w-3.5 h-3.5 animate-spin text-indigo-600"
                  />
                  <EyeOff
                    v-else-if="isSecretRevealed(item.id)"
                    class="w-3.5 h-3.5 text-slate-600"
                  />
                  <Eye
                    v-else
                    class="w-3.5 h-3.5"
                  />
                </button>

                <!-- Copy Secret Button -->
                <button
                  v-if="canRevealItem(item)"
                  type="button"
                  :disabled="isSecretLoading(item.id)"
                  class="text-slate-400 hover:text-blue-600 disabled:opacity-50 transition-colors p-0.5 rounded hover:bg-slate-200/60 cursor-pointer"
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

                <!-- Rotate Secret Button -->
                <button
                  v-if="canRotateItem(item)"
                  type="button"
                  :disabled="rotatingSecretId === item.id"
                  class="text-slate-400 hover:text-amber-600 disabled:opacity-50 transition-colors p-0.5 rounded hover:bg-slate-200/60 cursor-pointer"
                  title="Rotasi / Terbitkan Ulang Client Secret"
                  @click.stop="handleRotateSecret(item)"
                >
                  <Loader2
                    v-if="rotatingSecretId === item.id"
                    class="w-3.5 h-3.5 animate-spin text-amber-600"
                  />
                  <RotateCcw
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
                v-for="(s, idx) in item.scopes"
                :key="typeof s === 'string' ? s : (s.id || idx)"
                class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200"
              >
                {{ formatScopeLabel(s) }}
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
