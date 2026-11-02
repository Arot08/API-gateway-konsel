<script setup lang="ts">
import { ref } from 'vue';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseSelect from '@/components/common/BaseSelect.vue';
import BaseBadge from '@/components/common/BaseBadge.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import ConfirmModal from '@/components/common/ConfirmModal.vue';
import DataTable, { type TableColumn } from '@/components/common/DataTable.vue';
import LoadingState from '@/components/common/LoadingState.vue';
import EmptyState from '@/components/common/EmptyState.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import { Search, Plus, Key } from 'lucide-vue-next';

// Interactive state for testing components
const sampleInput = ref('');
const sampleSelect = ref('01');
const showModal = ref(false);
const showConfirm = ref(false);
const tablePage = ref(1);

// Static demo data for Table component
const demoColumns: TableColumn[] = [
  { key: 'kdDesa', label: 'Kode Desa', width: '130px' },
  { key: 'namaDesa', label: 'Nama Desa' },
  { key: 'namaKecamatan', label: 'Kecamatan' },
  { key: 'status', label: 'Status Integrasi', width: '160px' },
  { key: 'actions', label: 'Aksi', width: '120px' },
];

const demoItems = [
  {
    kdDesa: '01.2003',
    namaDesa: 'Desa Lapoa (Demo)',
    namaKecamatan: 'Tinanggea',
    status: 'APPROVED',
  },
  {
    kdDesa: '01.2004',
    namaDesa: 'Desa Akuni (Demo)',
    namaKecamatan: 'Tinanggea',
    status: 'PENDING',
  },
  {
    kdDesa: '02.2001',
    namaDesa: 'Desa Andoolo Utama (Demo)',
    namaKecamatan: 'Andoolo',
    status: 'SUSPENDED',
  },
];

const sampleSelectOptions = [
  { label: '01 - Tinanggea', value: '01' },
  { label: '02 - Andoolo', value: '02' },
  { label: '03 - Palangga', value: '03' },
  { label: '04 - Landono', value: '04' },
];
</script>

<template>
  <DashboardLayout>
    <div class="space-y-8">
      <!-- Title & Banner -->
      <div class="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700">
              Tahap 3 — Design System
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700">
              Data Statis Demo
            </span>
          </div>
          <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
            Design System & Layout Pemkab Konawe Selatan
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">
            Katalog komponen antarmuka terstandarisasi untuk administrasi API Gateway & eksplorasi SISKEUDES.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            variant="outline"
            size="sm"
            @click="showModal = true"
          >
            Buka Modal Uji
          </BaseButton>
          <BaseButton
            variant="primary"
            size="sm"
            @click="showConfirm = true"
          >
            <Plus class="w-4 h-4" />
            Konfirmasi Uji
          </BaseButton>
        </div>
      </div>

      <!-- Section: Color Palette & Hierarchy -->
      <BaseCard
        title="1. Palet Warna & Visual Hierarchy"
        subtitle="Karakteristik Hybrid Government Administration + Modern API Management"
      >
        <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          <div class="p-3 rounded-lg bg-slate-900 text-white text-xs">
            <div class="font-bold">
              Navy 900
            </div>
            <div class="text-[10px] opacity-75">
              #0f172a (Sidebar/Header)
            </div>
          </div>
          <div class="p-3 rounded-lg bg-blue-600 text-white text-xs">
            <div class="font-bold">
              Brand Blue 600
            </div>
            <div class="text-[10px] opacity-75">
              #2563eb (Primary Action)
            </div>
          </div>
          <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs">
            <div class="font-bold">
              Background
            </div>
            <div class="text-[10px] text-slate-500">
              #f8fafc (App Canvas)
            </div>
          </div>
          <div class="p-3 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs">
            <div class="font-bold">
              Surface
            </div>
            <div class="text-[10px] text-slate-500">
              #ffffff (Cards/Table)
            </div>
          </div>
          <div class="p-3 rounded-lg bg-emerald-600 text-white text-xs">
            <div class="font-bold">
              Emerald 600
            </div>
            <div class="text-[10px] opacity-75">
              Status: Approved / Up
            </div>
          </div>
          <div class="p-3 rounded-lg bg-amber-500 text-white text-xs">
            <div class="font-bold">
              Amber 500
            </div>
            <div class="text-[10px] opacity-75">
              Status: Pending / Warning
            </div>
          </div>
        </div>
      </BaseCard>

      <!-- Section: Buttons & Badges -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Buttons -->
        <BaseCard
          title="2. Komponen Tombol (BaseButton)"
          subtitle="Varian interaksi, ukuran, dan status loading"
        >
          <div class="space-y-4">
            <div class="flex flex-wrap items-center gap-2">
              <BaseButton variant="primary">
                Primary
              </BaseButton>
              <BaseButton variant="secondary">
                Secondary
              </BaseButton>
              <BaseButton variant="outline">
                Outline
              </BaseButton>
              <BaseButton variant="danger">
                Danger
              </BaseButton>
              <BaseButton variant="ghost">
                Ghost
              </BaseButton>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <BaseButton size="sm">
                Small (sm)
              </BaseButton>
              <BaseButton size="md">
                Medium (md)
              </BaseButton>
              <BaseButton size="lg">
                Large (lg)
              </BaseButton>
              <BaseButton
                loading
                size="sm"
              >
                Menyimpan...
              </BaseButton>
              <BaseButton
                disabled
                size="sm"
              >
                Disabled
              </BaseButton>
            </div>
          </div>
        </BaseCard>

        <!-- Badges -->
        <BaseCard
          title="3. Status Badge (BaseBadge)"
          subtitle="Penanda status perizinan aplikasi & konektivitas backend"
        >
          <div class="space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <BaseBadge
                variant="APPROVED"
                with-dot
              >
                APPROVED
              </BaseBadge>
              <BaseBadge
                variant="PENDING"
                with-dot
              >
                PENDING
              </BaseBadge>
              <BaseBadge
                variant="REJECTED"
                with-dot
              >
                REJECTED
              </BaseBadge>
              <BaseBadge
                variant="SUSPENDED"
                with-dot
              >
                SUSPENDED
              </BaseBadge>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <BaseBadge
                variant="UP"
                with-dot
              >
                GATEWAY UP
              </BaseBadge>
              <BaseBadge
                variant="PARTIAL_OUTAGE"
                with-dot
              >
                PARTIAL OUTAGE
              </BaseBadge>
              <BaseBadge
                variant="DOWN"
                with-dot
              >
                DOWN
              </BaseBadge>
              <BaseBadge variant="info">
                INFO SCOPE
              </BaseBadge>
              <BaseBadge variant="neutral">
                KODE: 01.2003
              </BaseBadge>
            </div>
          </div>
        </BaseCard>
      </div>

      <!-- Section: Inputs & Selects -->
      <BaseCard
        title="4. Komponen Input & Formulir"
        subtitle="Form control berstandar aksesibilitas dan validasi visual"
      >
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BaseInput
            v-model="sampleInput"
            label="Pencarian Nama Desa / Aplikasi"
            placeholder="Ketik kata kunci..."
            hint="Input mendukung prefix/suffix ikon"
          >
            <template #prefix>
              <Search class="w-4 h-4" />
            </template>
          </BaseInput>

          <BaseSelect
            v-model="sampleSelect"
            label="Pilih Kecamatan"
            :options="sampleSelectOptions"
            hint="Daftar wilayah Kabupaten Konawe Selatan"
          />

          <BaseInput
            model-value="Client Secret Rahasia"
            label="Input Error / Terproteksi"
            error="Format secret tidak valid atau kadaluwarsa"
            readonly
          >
            <template #prefix>
              <Key class="w-4 h-4" />
            </template>
          </BaseInput>
        </div>
      </BaseCard>

      <!-- Section: Data Table -->
      <BaseCard
        title="5. Data Table & Pagination (DataTable)"
        subtitle="Tabel data reusable dengan pagination terintegrasi"
        no-padding
      >
        <DataTable
          :columns="demoColumns"
          :items="demoItems"
          :current-page="tablePage"
          :total-pages="3"
          :total-items="30"
          :page-size="10"
          @update:current-page="tablePage = $event"
        >
          <template #cell(kdDesa)="{ value }">
            <span class="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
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

          <template #cell(actions)>
            <BaseButton
              variant="outline"
              size="sm"
            >
              Detail
            </BaseButton>
          </template>
        </DataTable>
      </BaseCard>

      <!-- Section: States Showcase -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <BaseCard title="Loading State">
          <LoadingState
            message="Menghubungkan ke SQL Server..."
            sub-message="Sinkronisasi metadata SISKEUDES 2025"
          />
        </BaseCard>

        <BaseCard title="Empty State">
          <EmptyState
            title="Belum Ada Whitelist"
            description="Belum ada IP address atau kode desa yang didaftarkan untuk aplikasi ini."
          />
        </BaseCard>

        <BaseCard title="Error State">
          <ErrorState message="Koneksi gateway ke database SISKEUDES terputus (Timeout 15s)." />
        </BaseCard>
      </div>
    </div>

    <!-- Modal Uji -->
    <BaseModal
      :open="showModal"
      title="Detail Modal Aksesibilitas"
      subtitle="Modal dialog dengan keyboard navigation dan backdrop blur"
      @update:open="showModal = $event"
    >
      <div class="space-y-3 text-sm text-slate-600">
        <p>
          Komponen modal ini dirancang dengan standar WAI-ARIA (<code class="bg-slate-100 px-1 py-0.5 rounded text-xs text-blue-600">role="dialog"</code>, <code class="bg-slate-100 px-1 py-0.5 rounded text-xs text-blue-600">aria-modal="true"</code>).
        </p>
        <p>
          Mendukung tombol <kbd class="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-xs">Escape</kbd> untuk menutup serta penanganan focus trap.
        </p>
      </div>
      <template #footer>
        <BaseButton
          variant="secondary"
          size="sm"
          @click="showModal = false"
        >
          Tutup
        </BaseButton>
        <BaseButton
          variant="primary"
          size="sm"
          @click="showModal = false"
        >
          Simpan Perubahan
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Modal Konfirmasi Uji -->
    <ConfirmModal
      :open="showConfirm"
      title="Nonaktifkan Akses Aplikasi?"
      message="Tindakan ini akan menangguhkan seluruh token OAuth 2.0 yang sedang aktif untuk aplikasi ini."
      confirm-text="Ya, Nonaktifkan"
      variant="danger"
      @update:open="showConfirm = $event"
      @confirm="showConfirm = false"
    />
  </DashboardLayout>
</template>
