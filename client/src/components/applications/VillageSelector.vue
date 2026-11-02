<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { siskeudesService } from '@/services/siskeudes.service';
import type { KecamatanItem, DesaItem } from '@/types/siskeudes.types';
import {
  Search,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
  Building2,
  MapPin,
  RefreshCw,
  X,
} from 'lucide-vue-next';

interface Props {
  modelValue: string[];
  maxHeight?: string;
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  maxHeight: 'max-h-[380px]',
  disabled: false,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

// Cache master data wilayah di level modul agar instan & tidak membebani SQL Server
let cachedKecamatans: KecamatanItem[] | null = null;
let cachedDesas: DesaItem[] | null = null;

// State
const loading = ref(false);
const error = ref<string | null>(null);
const kecamatans = ref<KecamatanItem[]>([]);
const allDesas = ref<DesaItem[]>([]);
const searchQuery = ref('');
const expandedKecamatan = ref<Record<string, boolean>>({});

// Fetch master kecamatan dan desa
async function loadMasterWilayah(forceReload = false) {
  if (!forceReload && cachedKecamatans && cachedDesas && cachedKecamatans.length > 0) {
    kecamatans.value = cachedKecamatans;
    allDesas.value = cachedDesas;
    return;
  }

  loading.value = true;
  error.value = null;
  try {
    const kecRes = await siskeudesService.getKecamatan();
    const desaRes = await siskeudesService.getDesa();
    kecamatans.value = kecRes.data || [];
    allDesas.value = desaRes.data || [];
    cachedKecamatans = kecamatans.value;
    cachedDesas = allDesas.value;
  } catch (err: any) {
    const detail = err?.error || err?.detail;
    error.value = detail ? `${err?.message || 'Gagal memuat wilayah'}: ${detail}` : (err?.message || 'Gagal memuat master data wilayah.');
  } finally {
    loading.value = false;
  }
}

// Map desa per kecamatan
const desasByKecamatan = computed(() => {
  const map: Record<string, DesaItem[]> = {};
  for (const kec of kecamatans.value) {
    map[kec.kdKec] = [];
  }
  for (const desa of allDesas.value) {
    if (!map[desa.kdKec]) {
      map[desa.kdKec] = [];
    }
    map[desa.kdKec].push(desa);
  }
  return map;
});

// Filter pencarian
const filteredKecamatans = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) {
    return kecamatans.value.map((kec) => ({
      ...kec,
      desas: desasByKecamatan.value[kec.kdKec] || [],
    }));
  }

  // Jika sedang mencari, otomatis buka akordeon kecamatan yang memiliki desa cocok
  return kecamatans.value
    .map((kec) => {
      const matchKec = kec.namaKecamatan.toLowerCase().includes(q) || kec.kdKec.includes(q);
      const allDesaInKec = desasByKecamatan.value[kec.kdKec] || [];
      const matchedDesas = allDesaInKec.filter(
        (d) =>
          d.namaDesa.toLowerCase().includes(q) ||
          d.kdDesa.includes(q) ||
          matchKec,
      );
      return {
        ...kec,
        desas: matchedDesas,
        hasMatch: matchKec || matchedDesas.length > 0,
      };
    })
    .filter((k) => k.hasMatch);
});

// Otomatis buka akordeon saat ada pencarian
watch(searchQuery, (newVal) => {
  if (newVal.trim().length > 0) {
    for (const kec of filteredKecamatans.value) {
      expandedKecamatan.value[kec.kdKec] = true;
    }
  }
});

// Toggle expand accordion
function toggleAccordion(kdKec: string) {
  expandedKecamatan.value[kdKec] = !expandedKecamatan.value[kdKec];
}

// Check status seleksi
const totalAvailableDesaCount = computed(() => allDesas.value.length);
// Normalisasi kode desa: "01.2003." (SQL Server) dan "01.2003" (MySQL) dianggap sama
function normCode(code: string): string {
  const trimmed = (code || '').trim();
  return trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
}

// Himpunan kode ternormalisasi & unik (anti duplikasi)
const selectedCodesSet = computed(() => new Set(props.modelValue.map(normCode).filter(Boolean)));
const selectedCount = computed(() => selectedCodesSet.value.size);

function isDesaSelected(kdDesa: string): boolean {
  return selectedCodesSet.value.has(normCode(kdDesa));
}

function getKecamatanSelectionState(kdKec: string): 'all' | 'some' | 'none' {
  const desas = desasByKecamatan.value[kdKec] || [];
  if (desas.length === 0) return 'none';
  const selectedInKec = desas.filter((d) => isDesaSelected(d.kdDesa)).length;
  if (selectedInKec === desas.length) return 'all';
  if (selectedInKec > 0) return 'some';
  return 'none';
}

function getSelectedCountInKec(kdKec: string): number {
  const desas = desasByKecamatan.value[kdKec] || [];
  return desas.filter((d) => isDesaSelected(d.kdDesa)).length;
}

// Action: Centang/Uncentang Desa Tunggal
function toggleDesa(kdDesa: string) {
  if (props.disabled) return;
  const current = new Set(selectedCodesSet.value);
  const code = normCode(kdDesa);
  if (current.has(code)) {
    current.delete(code);
  } else {
    current.add(code);
  }
  emit('update:modelValue', Array.from(current));
}

// Action: Centang/Uncentang Seluruh Desa di 1 Kecamatan
function toggleKecamatan(kdKec: string) {
  if (props.disabled) return;
  const desas = desasByKecamatan.value[kdKec] || [];
  const current = new Set(selectedCodesSet.value);
  const state = getKecamatanSelectionState(kdKec);

  for (const d of desas) {
    if (state === 'all') {
      current.delete(normCode(d.kdDesa));
    } else {
      current.add(normCode(d.kdDesa));
    }
  }
  emit('update:modelValue', Array.from(current));
}

// Action: Pilih Seluruh Kabupaten (351 desa)
function selectAllKabupaten() {
  if (props.disabled) return;
  const allCodes = Array.from(new Set(allDesas.value.map((d) => normCode(d.kdDesa))));
  emit('update:modelValue', allCodes);
}

// Action: Batal Semua
function clearSelection() {
  if (props.disabled) return;
  emit('update:modelValue', []);
}

onMounted(() => {
  loadMasterWilayah();
});
</script>

<template>
  <div class="space-y-3">
    <!-- Action Bar & Controls -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
      <div class="flex items-center gap-2">
        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
          {{ selectedCount }} / {{ totalAvailableDesaCount || 351 }} Desa Terpilih
        </span>
        <span
          v-if="selectedCount === totalAvailableDesaCount && totalAvailableDesaCount > 0"
          class="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200"
        >
          Akses Seluruh Kabupaten Aktif
        </span>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="disabled || loading"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 transition-colors disabled:opacity-50 cursor-pointer"
          @click="selectAllKabupaten"
        >
          <CheckSquare class="w-3.5 h-3.5" />
          Pilih Seluruh Kabupaten
        </button>

        <button
          v-if="selectedCount > 0"
          type="button"
          :disabled="disabled || loading"
          class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
          @click="clearSelection"
        >
          <Square class="w-3.5 h-3.5 text-slate-400" />
          Batal Semua
        </button>
      </div>
    </div>

    <!-- Search Input -->
    <div class="relative">
      <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        v-model="searchQuery"
        type="text"
        :disabled="disabled || loading"
        placeholder="Cari nama desa, kecamatan, atau kode (cth: Lapoa, Tinanggea, 2003)..."
        class="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white disabled:bg-slate-100"
      />
      <button
        v-if="searchQuery"
        type="button"
        class="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
        @click="searchQuery = ''"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Loading State -->
    <div
      v-if="loading"
      class="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center gap-2"
    >
      <RefreshCw class="w-4 h-4 animate-spin text-blue-600" />
      Memuat daftar 25 kecamatan dan 351 desa SISKEUDES...
    </div>

    <!-- Error State -->
    <div
      v-else-if="error"
      class="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200 flex items-center justify-between"
    >
      <span>{{ error }}</span>
      <button
        type="button"
        class="underline font-semibold ml-2 cursor-pointer shrink-0"
        @click="loadMasterWilayah(true)"
      >
        Coba lagi
      </button>
    </div>

    <!-- Accordion List per Kecamatan -->
    <div
      v-else
      :class="['space-y-2 overflow-y-auto pr-1 border border-slate-200 rounded-xl p-2 bg-white', maxHeight]"
    >
      <div
        v-for="kec in filteredKecamatans"
        :key="kec.kdKec"
        class="rounded-lg border transition-all overflow-hidden"
        :class="
          getKecamatanSelectionState(kec.kdKec) === 'all'
            ? 'border-blue-300 bg-blue-50/20'
            : getKecamatanSelectionState(kec.kdKec) === 'some'
              ? 'border-amber-300 bg-amber-50/20'
              : 'border-slate-200 bg-white'
        "
      >
        <!-- Kecamatan Header (Clickable Accordion + Select All in Kec) -->
        <div class="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50/80 transition-colors select-none">
          <div class="flex items-center gap-2.5 flex-1 min-w-0">
            <!-- Checkbox Kecamatan -->
            <input
              type="checkbox"
              :checked="getKecamatanSelectionState(kec.kdKec) === 'all'"
              .indeterminate="getKecamatanSelectionState(kec.kdKec) === 'some'"
              :disabled="disabled"
              class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
              @click.stop
              @change="toggleKecamatan(kec.kdKec)"
            />

            <!-- Toggle Accordion Label -->
            <div
              class="flex items-center gap-1.5 flex-1 cursor-pointer min-w-0"
              @click="toggleAccordion(kec.kdKec)"
            >
              <Building2 class="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span class="text-xs font-bold text-slate-900 truncate uppercase">
                {{ kec.namaKecamatan }}
              </span>
              <span class="text-[10px] text-slate-400 font-mono">
                ({{ kec.kdKec }})
              </span>
            </div>
          </div>

          <!-- Right side: Selection count badge + Chevron -->
          <div
            class="flex items-center gap-2 cursor-pointer ml-2"
            @click="toggleAccordion(kec.kdKec)"
          >
            <span
              class="px-2 py-0.5 rounded text-[10px] font-semibold font-mono"
              :class="
                getKecamatanSelectionState(kec.kdKec) === 'all'
                  ? 'bg-blue-100 text-blue-800'
                  : getKecamatanSelectionState(kec.kdKec) === 'some'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-500'
              "
            >
              {{ getSelectedCountInKec(kec.kdKec) }} / {{ kec.desas?.length || kec.jumlahDesa }} Desa
            </span>

            <component
              :is="expandedKecamatan[kec.kdKec] ? ChevronDown : ChevronRight"
              class="w-4 h-4 text-slate-400"
            />
          </div>
        </div>

        <!-- Desa List (Expanded Accordion Body) -->
        <div
          v-if="expandedKecamatan[kec.kdKec]"
          class="px-3 pb-3 pt-1 border-t border-slate-100 bg-slate-50/50"
        >
          <div
            v-if="kec.desas && kec.desas.length > 0"
            class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 pt-1.5"
          >
            <label
              v-for="desa in kec.desas"
              :key="desa.kdDesa"
              class="flex items-center gap-2 p-1.5 rounded-lg border text-xs cursor-pointer select-none transition-all"
              :class="
                isDesaSelected(desa.kdDesa)
                  ? 'bg-blue-50 border-blue-300 text-blue-900 shadow-2xs font-semibold'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/70'
              "
            >
              <input
                type="checkbox"
                :checked="isDesaSelected(desa.kdDesa)"
                :disabled="disabled"
                class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                @change="toggleDesa(desa.kdDesa)"
              />
              <div class="min-w-0 flex-1 truncate">
                <span class="truncate block">{{ desa.namaDesa }}</span>
                <span class="text-[9px] font-mono text-slate-400 block">{{ desa.kdDesa }}</span>
              </div>
            </label>
          </div>

          <div
            v-else
            class="p-2 text-center text-xs text-slate-400 italic"
          >
            Tidak ada desa yang cocok dengan pencarian di kecamatan ini.
          </div>
        </div>
      </div>

      <!-- Empty Filter State -->
      <div
        v-if="filteredKecamatans.length === 0"
        class="p-8 text-center text-xs text-slate-500"
      >
        <MapPin class="w-6 h-6 text-slate-300 mx-auto mb-2" />
        Tidak ada kecamatan atau desa yang cocok dengan kata kunci "{{ searchQuery }}".
      </div>
    </div>
  </div>
</template>
