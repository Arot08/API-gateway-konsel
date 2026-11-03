<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import LoadingState from './LoadingState.vue';
import EmptyState from './EmptyState.vue';
import ErrorState from './ErrorState.vue';
import Pagination from './Pagination.vue';

export interface TableColumn {
  key: string;
  label: string;
  headerClass?: string;
  cellClass?: string;
  width?: string;
}

interface Props {
  columns: TableColumn[];
  items: Record<string, any>[];
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  // Pagination
  paginate?: boolean;
  manualPagination?: boolean;
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  pageSizeOptions?: number[];
  showPageSizeSelector?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  error: null,
  emptyTitle: 'Tidak Ada Data',
  emptyDescription: 'Tidak ada baris data yang cocok dengan kriteria.',
  paginate: true,
  manualPagination: false,
  currentPage: undefined,
  totalPages: undefined,
  totalItems: undefined,
  pageSize: 10,
  pageSizeOptions: () => [10, 25, 50, 100],
  showPageSizeSelector: true,
});

const emit = defineEmits<{
  (e: 'update:currentPage', page: number): void;
  (e: 'pageChange', page: number): void;
  (e: 'update:pageSize', size: number): void;
  (e: 'pageSizeChange', size: number): void;
  (e: 'retry'): void;
}>();

// Internal state for client-side pagination
const internalCurrentPage = ref(props.currentPage ?? 1);
const internalPageSize = ref(props.pageSize ?? 10);

// Sync from props if provided
watch(
  () => props.currentPage,
  (val) => {
    if (val !== undefined && val !== internalCurrentPage.value) {
      internalCurrentPage.value = val;
    }
  },
);

watch(
  () => props.pageSize,
  (val) => {
    if (val !== undefined && val !== internalPageSize.value) {
      internalPageSize.value = val;
    }
  },
);

// Mode: Manual (server-side / parent handles slicing) or Automatic (client-side slicing)
const isManual = computed(() => {
  return props.manualPagination || (props.totalPages !== undefined && props.totalItems !== undefined);
});

const effectivePageSize = computed(() => {
  return isManual.value ? (props.pageSize ?? 10) : internalPageSize.value;
});

const effectiveTotalItems = computed(() => {
  return isManual.value ? (props.totalItems ?? props.items.length) : props.items.length;
});

const effectiveTotalPages = computed(() => {
  if (isManual.value) {
    return Math.max(1, props.totalPages ?? 1);
  }
  return Math.max(1, Math.ceil(props.items.length / Math.max(1, effectivePageSize.value)));
});

const effectiveCurrentPage = computed(() => {
  if (isManual.value) {
    return props.currentPage ?? 1;
  }
  return Math.min(Math.max(1, internalCurrentPage.value), effectiveTotalPages.value);
});

// Auto-reset page if items length shrinks significantly (e.g. search filter) in automatic mode
watch(
  () => props.items.length,
  () => {
    if (!isManual.value) {
      const maxPages = Math.max(1, Math.ceil(props.items.length / Math.max(1, effectivePageSize.value)));
      if (internalCurrentPage.value > maxPages) {
        internalCurrentPage.value = 1;
        emit('update:currentPage', 1);
        emit('pageChange', 1);
      }
    }
  },
);

// Items to display in the table
const displayedItems = computed(() => {
  if (!props.paginate || isManual.value) {
    return props.items;
  }
  const start = (effectiveCurrentPage.value - 1) * effectivePageSize.value;
  return props.items.slice(start, start + effectivePageSize.value);
});

function handlePageChange(page: number) {
  internalCurrentPage.value = page;
  emit('update:currentPage', page);
  emit('pageChange', page);
}

function handlePageSizeChange(size: number) {
  internalPageSize.value = size;
  internalCurrentPage.value = 1;
  emit('update:pageSize', size);
  emit('pageSizeChange', size);
  emit('update:currentPage', 1);
  emit('pageChange', 1);
}
</script>

<template>
  <div class="w-full bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600 select-none">
            <th
              v-for="col in columns"
              :key="col.key"
              :style="col.width ? { width: col.width } : undefined"
              :class="['px-4 py-3', col.headerClass]"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100 text-sm text-slate-700">
          <!-- Loading State -->
          <tr v-if="loading">
            <td
              :colspan="columns.length"
              class="p-0"
            >
              <LoadingState message="Memuat data tabel..." />
            </td>
          </tr>

          <!-- Error State -->
          <tr v-else-if="error">
            <td
              :colspan="columns.length"
              class="p-0"
            >
              <ErrorState
                :message="error"
                @retry="$emit('retry')"
              />
            </td>
          </tr>

          <!-- Empty State -->
          <tr v-else-if="props.items.length === 0">
            <td
              :colspan="columns.length"
              class="p-0"
            >
              <EmptyState
                :title="emptyTitle"
                :description="emptyDescription"
              />
            </td>
          </tr>

          <!-- Data Rows -->
          <template v-else>
            <tr
              v-for="(item, rowIdx) in displayedItems"
              :key="item.id || rowIdx"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td
                v-for="col in columns"
                :key="col.key"
                :class="['px-4 py-3 text-slate-800 align-middle', col.cellClass]"
              >
                <slot
                  :name="`cell(${col.key})`"
                  :item="item"
                  :value="item[col.key]"
                  :index="rowIdx"
                >
                  {{ item[col.key] !== undefined && item[col.key] !== null ? item[col.key] : '-' }}
                </slot>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <Pagination
      v-if="!loading && !error && paginate && effectiveTotalItems > 0"
      :current-page="effectiveCurrentPage"
      :total-pages="effectiveTotalPages"
      :total-items="effectiveTotalItems"
      :page-size="effectivePageSize"
      :page-size-options="pageSizeOptions"
      :show-page-size-selector="showPageSizeSelector"
      @update:current-page="handlePageChange"
      @change="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @page-size-change="handlePageSizeChange"
    />
  </div>
</template>
