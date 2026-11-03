<script setup lang="ts">
import { computed } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';

interface Props {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  showPageSizeSelector?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  totalItems: 0,
  pageSize: 10,
  pageSizeOptions: () => [10, 25, 50, 100],
  showPageSizeSelector: true,
});

const emit = defineEmits<{
  (e: 'update:currentPage', page: number): void;
  (e: 'change', page: number): void;
  (e: 'update:pageSize', size: number): void;
  (e: 'pageSizeChange', size: number): void;
}>();

function goToPage(page: number) {
  if (page >= 1 && page <= props.totalPages && page !== props.currentPage) {
    emit('update:currentPage', page);
    emit('change', page);
  }
}

function handlePageSizeChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  const newSize = Number(target.value);
  emit('update:pageSize', newSize);
  emit('pageSizeChange', newSize);
}

const displayedPages = computed(() => {
  const current = props.currentPage;
  const total = props.totalPages;
  const delta = 2;
  const pages: (number | string)[] = [];

  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - delta && i <= current + delta)) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return pages;
});
</script>

<template>
  <div class="flex flex-col sm:flex-row items-center justify-between gap-3 py-3 px-4 border-t border-slate-100 text-xs text-slate-600 select-none">
    <!-- Info & Page Size Selector -->
    <div class="flex flex-wrap items-center gap-3">
      <span v-if="totalItems > 0">
        Menampilkan data ke
        <strong class="font-semibold text-slate-900">{{ (currentPage - 1) * pageSize + 1 }}</strong>
        hingga
        <strong class="font-semibold text-slate-900">{{ Math.min(currentPage * pageSize, totalItems) }}</strong>
        dari
        <strong class="font-semibold text-slate-900">{{ totalItems }}</strong> baris
      </span>
      <span v-else>
        Halaman <strong class="font-semibold text-slate-900">{{ currentPage }}</strong> dari <strong class="font-semibold text-slate-900">{{ totalPages }}</strong>
      </span>

      <!-- Page Size Dropdown -->
      <div
        v-if="showPageSizeSelector && totalItems > 5"
        class="flex items-center gap-1.5 pl-2 border-l border-slate-200 text-slate-500"
      >
        <span>Baris per halaman:</span>
        <select
          :value="pageSize"
          class="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          @change="handlePageSizeChange"
        >
          <option
            v-for="opt in pageSizeOptions"
            :key="opt"
            :value="opt"
          >
            {{ opt }}
          </option>
        </select>
      </div>
    </div>

    <!-- Navigation Buttons -->
    <div class="flex items-center gap-1">
      <button
        type="button"
        :disabled="currentPage <= 1"
        class="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Halaman sebelumnya"
        title="Halaman sebelumnya"
        @click="goToPage(currentPage - 1)"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>

      <template
        v-for="(p, idx) in displayedPages"
        :key="idx"
      >
        <span
          v-if="p === '...'"
          class="px-2 py-1 text-slate-400 select-none"
        >
          ...
        </span>
        <button
          v-else
          type="button"
          :class="[
            'px-2.5 py-1 rounded text-xs font-medium border transition-colors cursor-pointer',
            p === currentPage
              ? 'bg-blue-600 border-blue-600 text-white shadow-2xs font-semibold'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50',
          ]"
          @click="goToPage(Number(p))"
        >
          {{ p }}
        </button>
      </template>

      <button
        type="button"
        :disabled="currentPage >= totalPages"
        class="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Halaman berikutnya"
        title="Halaman berikutnya"
        @click="goToPage(currentPage + 1)"
      >
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
