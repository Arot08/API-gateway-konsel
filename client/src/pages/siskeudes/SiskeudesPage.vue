<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseSelect, { type SelectOption } from '@/components/common/BaseSelect.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import siskeudesService from '@/services/siskeudes.service';
import type {
  KecamatanItem,
  KecamatanDetail,
  DesaItem,
} from '@/types/siskeudes.types';
import { Search, Info, RefreshCw, UserCheck, Eye } from 'lucide-vue-next';

const activeTab = ref<'kecamatan' | 'desa' | 'keuangan'>('kecamatan');

// State Kecamatan
const kecamatanList = ref<KecamatanItem[]>([]);
const loadingKecamatan = ref(false);
const errorKecamatan = ref<string | null>(null);
const searchKecamatan = ref('');

// State Detail Kecamatan Modal
const showKecModal = ref(false);
const loadingKecDetail = ref(false);
const selectedKecDetail = ref<KecamatanDetail | null>(null);

// State Desa
const desaList = ref<DesaItem[]>([]);
const loadingDesa = ref(false);
const errorDesa = ref<string | null>(null);
const searchDesa = ref('');
const selectedKecFilter = ref('');
const desaPage = ref(1);
const desaPageSize = 15;

// State Detail Desa Modal
const showDesaModal = ref(false);
const loadingDesaDetail = ref(false);
const selectedDesaDetail = ref<DesaItem | null>(null);

// Columns definition
const kecamatanColumns: TableColumn[] = [
  { key: 'kdKec', label: 'Kode Kec', width: '130px' },
  { key: 'namaKecamatan', label: 'Nama Kecamatan' },
  { key: 'jumlahDesa', label: 'Jumlah Desa', width: '150px' },
  { key: 'actions', label: 'Aksi', width: '130px' },
];

const desaColumns: TableColumn[] = [
  { key: 'kdDesa', label: 'Kode Desa', width: '140px' },
  { key: 'namaDesa', label: 'Nama Desa' },
  { key: 'namaKecamatan', label: 'Kecamatan', width: '180px' },
  { key: 'kades', label: 'Kepala Desa', width: '200px' },
  { key: 'actions', label: 'Aksi', width: '130px' },
];

// Fetch Kecamatan
async function loadKecamatan() {
  loadingKecamatan.value = true;
  errorKecamatan.value = null;
  try {
    const res = await siskeudesService.getKecamatan(searchKecamatan.value);
    kecamatanList.value = res.data || [];
  } catch (err: any) {
    errorKecamatan.value = err?.message || 'Gagal mengambil data kecamatan.';
  } finally {
    loadingKecamatan.value = false;
  }
}

// Open Kecamatan Detail
async function openKecamatanDetail(kdKec: string) {
  showKecModal.value = true;
  loadingKecDetail.value = true;
  selectedKecDetail.value = null;
  try {
    const res = await siskeudesService.getKecamatanByKode(kdKec);
    selectedKecDetail.value = res.data;
  } catch (err: any) {
    console.error(err);
  } finally {
    loadingKecDetail.value = false;
  }
}

// Fetch Desa
async function loadDesa() {
  loadingDesa.value = true;
  errorDesa.value = null;
  desaPage.value = 1;
  try {
    const res = await siskeudesService.getDesa({
      kd_kec: selectedKecFilter.value || undefined,
      search: searchDesa.value || undefined,
      include_profil: true,
    });
    desaList.value = res.data || [];
  } catch (err: any) {
    errorDesa.value = err?.message || 'Gagal mengambil data desa dari SQL Server.';
  } finally {
    loadingDesa.value = false;
  }
}

// Open Desa Detail
async function openDesaDetail(kdDesa: string) {
  showDesaModal.value = true;
  loadingDesaDetail.value = true;
  selectedDesaDetail.value = null;
  try {
    const res = await siskeudesService.getDesaByKode(kdDesa);
    selectedDesaDetail.value = res.data;
  } catch (err: any) {
    console.error(err);
  } finally {
    loadingDesaDetail.value = false;
  }
}

// Options filter kecamatan untuk dropdown desa
const kecamatanOptions = computed<SelectOption[]>(() => {
  const options: SelectOption[] = [{ label: 'Semua Kecamatan', value: '' }];
  for (const k of kecamatanList.value) {
    options.push({
      label: `${k.kdKec} - ${k.namaKecamatan}`,
      value: k.kdKec,
    });
  }
  return options;
});

// Client-side pagination for Desa list
const paginatedDesa = computed(() => {
  const start = (desaPage.value - 1) * desaPageSize;
  return desaList.value.slice(start, start + desaPageSize);
});

const totalDesaPages = computed(() => {
  return Math.ceil(desaList.value.length / desaPageSize) || 1;
});

// Watch tab change
watch(activeTab, (newTab) => {
  if (newTab === 'kecamatan' && kecamatanList.value.length === 0) {
    loadKecamatan();
  } else if (newTab === 'desa' && desaList.value.length === 0) {
    loadDesa();
  }
});

onMounted(() => {
  loadKecamatan();
});
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700">
              Database SISKEUDES 2025
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
              Read-Only
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Eksplorasi Data Master SISKEUDES
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
            Navigasi data master wilayah 25 kecamatan dan 336 desa se-Kabupaten Konawe Selatan.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            v-if="activeTab === 'kecamatan'"
            variant="outline"
            size="sm"
            :loading="loadingKecamatan"
            @click="loadKecamatan"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
          <BaseButton
            v-else-if="activeTab === 'desa'"
            variant="outline"
            size="sm"
            :loading="loadingDesa"
            @click="loadDesa"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Muat Ulang
          </BaseButton>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div class="flex items-center gap-2 border-b border-slate-200 text-xs font-medium">
        <button
          type="button"
          :class="[
            'pb-3 px-3 transition-colors border-b-2 font-semibold',
            activeTab === 'kecamatan'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          ]"
          @click="activeTab = 'kecamatan'"
        >
          Master Kecamatan ({{ kecamatanList.length || 25 }})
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
          Master & Profil Desa ({{ desaList.length || 336 }})
        </button>
        <button
          type="button"
          :class="[
            'pb-3 px-3 transition-colors border-b-2 font-semibold flex items-center gap-1.5',
            activeTab === 'keuangan'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-400 hover:text-slate-600',
          ]"
          @click="activeTab = 'keuangan'"
        >
          <span>Keuangan / APBDes / SPP</span>
          <span class="px-1.5 py-0.2 rounded text-[9px] bg-slate-100 text-slate-500 font-medium">
            Segera
          </span>
        </button>
      </div>

      <!-- TAB 1: KECAMATAN -->
      <template v-if="activeTab === 'kecamatan'">
        <BaseCard no-padding>
          <div class="p-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100">
            <div class="w-full sm:w-80">
              <BaseInput
                v-model="searchKecamatan"
                placeholder="Cari nama kecamatan..."
                @blur="loadKecamatan"
              >
                <template #prefix>
                  <Search class="w-4 h-4 text-slate-400" />
                </template>
              </BaseInput>
            </div>
            <span class="text-xs text-slate-500">
              Endpoint: <code class="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">GET /siskeudes/api/v1/kecamatan</code>
            </span>
          </div>

          <DataTable
            :columns="kecamatanColumns"
            :items="kecamatanList"
            :loading="loadingKecamatan"
            :error="errorKecamatan"
            empty-title="Tidak Ada Kecamatan"
            empty-description="Kecamatan tidak ditemukan dengan kata kunci tersebut."
            @retry="loadKecamatan"
          >
            <template #cell(kdKec)="{ value }">
              <span class="font-mono text-xs font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                {{ value }}
              </span>
            </template>

            <template #cell(jumlahDesa)="{ value }">
              <span class="font-semibold text-slate-800">
                {{ value }} Desa
              </span>
            </template>

            <template #cell(actions)="{ item }">
              <BaseButton
                variant="outline"
                size="sm"
                @click="openKecamatanDetail(item.kdKec)"
              >
                <Eye class="w-3.5 h-3.5" />
                Lihat Desa
              </BaseButton>
            </template>
          </DataTable>
        </BaseCard>
      </template>

      <!-- TAB 2: DESA -->
      <template v-else-if="activeTab === 'desa'">
        <BaseCard no-padding>
          <div class="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-b border-slate-100">
            <div class="sm:col-span-1">
              <BaseSelect
                v-model="selectedKecFilter"
                placeholder="Semua Kecamatan"
                :options="kecamatanOptions"
                @update:model-value="loadDesa"
              />
            </div>
            <div class="sm:col-span-2">
              <BaseInput
                v-model="searchDesa"
                placeholder="Cari nama desa..."
                @blur="loadDesa"
              >
                <template #prefix>
                  <Search class="w-4 h-4 text-slate-400" />
                </template>
              </BaseInput>
            </div>
          </div>

          <DataTable
            :columns="desaColumns"
            :items="paginatedDesa"
            :loading="loadingDesa"
            :error="errorDesa"
            :current-page="desaPage"
            :total-pages="totalDesaPages"
            :total-items="desaList.length"
            :page-size="desaPageSize"
            empty-title="Tidak Ada Desa"
            empty-description="Tidak ditemukan data desa sesuai filter yang dipilih."
            @update:current-page="desaPage = $event"
            @retry="loadDesa"
          >
            <template #cell(kdDesa)="{ value }">
              <span class="font-mono text-xs font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                {{ value }}
              </span>
            </template>

            <template #cell(kades)="{ item }">
              <span
                v-if="item.profil?.nmKades"
                class="text-xs font-medium text-slate-800 flex items-center gap-1"
              >
                <UserCheck class="w-3.5 h-3.5 text-blue-600" />
                {{ item.profil.nmKades }}
              </span>
              <span
                v-else
                class="text-xs text-slate-400 italic"
              >
                Belum terdata
              </span>
            </template>

            <template #cell(actions)="{ item }">
              <BaseButton
                variant="outline"
                size="sm"
                @click="openDesaDetail(item.kdDesa)"
              >
                <Eye class="w-3.5 h-3.5" />
                Profil
              </BaseButton>
            </template>
          </DataTable>
        </BaseCard>
      </template>

      <!-- TAB 3: KEUANGAN (STATUS NOTICE) -->
      <template v-else>
        <BaseCard title="Modul Penganggaran & Penatausahaan Kas Desa">
          <div class="space-y-4 text-xs text-slate-600 leading-relaxed">
            <div class="p-4 rounded-lg bg-blue-50/70 border border-blue-200/80 flex items-start gap-3">
              <Info class="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <h4 class="font-bold text-slate-900 mb-1">
                  Status Endpoint Keuangan SISKEUDES:
                </h4>
                <p>
                  Database SQL Server SISKEUDES 2025 telah menyediakan tabel transaksi APBDes (<code class="bg-white px-1 py-0.5 rounded font-mono">Ta_Anggaran</code>: 62.415 baris), Rencana Anggaran Biaya (<code class="bg-white px-1 py-0.5 rounded font-mono">Ta_RAB</code>: 25.435 baris), serta Surat Permintaan Pembayaran (<code class="bg-white px-1 py-0.5 rounded font-mono">Ta_SPP</code>: 38.617 baris).
                </p>
                <p class="mt-2">
                  REST endpoint backend untuk modul keuangan saat ini sedang dalam antrean rilis backend NestJS. Antarmuka tabel akan diaktifkan secara otomatis begitu endpoint REST siap dihubungkan.
                </p>
              </div>
            </div>
          </div>
        </BaseCard>
      </template>
    </div>

    <!-- MODAL DETAIL KECAMATAN & DAFTAR DESA -->
    <BaseModal
      :open="showKecModal"
      :title="selectedKecDetail ? `Kecamatan ${selectedKecDetail.kecamatan.namaKecamatan}` : 'Memuat Kecamatan...'"
      subtitle="Daftar desa yang berada di wilayah kecamatan ini"
      size="lg"
      @update:open="showKecModal = $event"
    >
      <div
        v-if="loadingKecDetail"
        class="py-8 text-center text-xs text-slate-500"
      >
        Memuat rincian desa dari database...
      </div>
      <div
        v-else-if="selectedKecDetail"
        class="space-y-4"
      >
        <div class="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
          <div>
            <span class="text-slate-500">Kode Wilayah:</span>
            <span class="font-mono font-bold text-slate-900 ml-1.5">{{ selectedKecDetail.kecamatan.kdKec }}</span>
          </div>
          <div>
            <span class="text-slate-500">Total Desa Terdata:</span>
            <span class="font-bold text-blue-700 ml-1.5">{{ selectedKecDetail.daftarDesa.length }} Desa</span>
          </div>
        </div>

        <div class="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600">
              <tr>
                <th class="px-3 py-2 w-28">
                  Kode Desa
                </th>
                <th class="px-3 py-2">
                  Nama Desa
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="d in selectedKecDetail.daftarDesa"
                :key="d.kdDesa"
                class="hover:bg-slate-50/80"
              >
                <td class="px-3 py-2 font-mono font-medium text-slate-700">
                  {{ d.kdDesa }}
                </td>
                <td class="px-3 py-2 text-slate-900 font-medium">
                  {{ d.namaDesa }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <template #footer>
        <BaseButton
          variant="secondary"
          size="sm"
          @click="showKecModal = false"
        >
          Tutup
        </BaseButton>
      </template>
    </BaseModal>

    <!-- MODAL DETAIL & PROFIL DESA -->
    <BaseModal
      :open="showDesaModal"
      :title="selectedDesaDetail ? `Detail Desa ${selectedDesaDetail.namaDesa}` : 'Memuat Data Desa...'"
      subtitle="Profil aparatur pemerintahan desa tahun anggaran 2025"
      size="lg"
      @update:open="showDesaModal = $event"
    >
      <div
        v-if="loadingDesaDetail"
        class="py-8 text-center text-xs text-slate-500"
      >
        Memuat data aparatur desa...
      </div>
      <div
        v-else-if="selectedDesaDetail"
        class="space-y-4"
      >
        <!-- Meta info -->
        <div class="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
          <div>
            <span class="text-slate-500 block">Kode Wilayah Desa</span>
            <span class="font-mono font-bold text-slate-900 text-sm">{{ selectedDesaDetail.kdDesa }}</span>
          </div>
          <div>
            <span class="text-slate-500 block">Kecamatan Induk</span>
            <span class="font-bold text-slate-900 text-sm">{{ selectedDesaDetail.namaKecamatan }} ({{ selectedDesaDetail.kdKec }})</span>
          </div>
        </div>

        <!-- Profil Aparatur Desa -->
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700">
          Aparatur Pemerintahan Desa (Ta_Desa)
        </h4>
        <dl class="divide-y divide-slate-100 text-xs border border-slate-200 rounded-lg overflow-hidden">
          <div class="px-3 py-2 flex justify-between bg-white">
            <dt class="text-slate-500 font-medium">
              Kepala Desa
            </dt>
            <dd class="text-slate-900 font-semibold">
              {{ selectedDesaDetail.profil?.nmKades || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-slate-50/50">
            <dt class="text-slate-500 font-medium">
              Sekretaris Desa
            </dt>
            <dd class="text-slate-900 font-semibold">
              {{ selectedDesaDetail.profil?.nmSekdes || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-white">
            <dt class="text-slate-500 font-medium">
              Kaur Keuangan
            </dt>
            <dd class="text-slate-900 font-semibold">
              {{ selectedDesaDetail.profil?.nmKaurKeu || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-slate-50/50">
            <dt class="text-slate-500 font-medium">
              Bendahara Desa
            </dt>
            <dd class="text-slate-900 font-semibold">
              {{ selectedDesaDetail.profil?.nmBendahara || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-white">
            <dt class="text-slate-500 font-medium">
              Status IDM
            </dt>
            <dd class="text-blue-700 font-semibold">
              {{ selectedDesaDetail.profil?.statusIdm || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-slate-50/50">
            <dt class="text-slate-500 font-medium">
              NPWP Desa
            </dt>
            <dd class="text-slate-800 font-mono">
              {{ selectedDesaDetail.profil?.npwp || '-' }}
            </dd>
          </div>
          <div class="px-3 py-2 flex justify-between bg-white">
            <dt class="text-slate-500 font-medium">
              Nomor Perdes
            </dt>
            <dd class="text-slate-800">
              {{ selectedDesaDetail.profil?.noPerdes || '-' }}
            </dd>
          </div>
        </dl>
      </div>
      <template #footer>
        <BaseButton
          variant="secondary"
          size="sm"
          @click="showDesaModal = false"
        >
          Tutup
        </BaseButton>
      </template>
    </BaseModal>
  </DashboardLayout>
</template>
