<script setup lang="ts">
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
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
}

withDefaults(defineProps<Props>(), {
  loading: false,
  error: null,
  emptyTitle: 'Tidak Ada Data',
  emptyDescription: 'Tidak ada baris data yang cocok dengan kriteria.',
  currentPage: 1,
  totalPages: 1,
  totalItems: 0,
  pageSize: 10,
});

defineEmits<{
  (e: 'update:currentPage', page: number): void;
  (e: 'pageChange', page: number): void;
  (e: 'retry'): void;
}>();
</script>

<template>
  <div class="w-full bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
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
          <tr v-else-if="items.length === 0">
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
              v-for="(item, rowIdx) in items"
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
      v-if="!loading && !error && items.length > 0 && totalPages > 1"
      :current-page="currentPage"
      :total-pages="totalPages"
      :total-items="totalItems"
      :page-size="pageSize"
      @update:current-page="$emit('update:currentPage', $event)"
      @change="$emit('pageChange', $event)"
    />
  </div>
</template>

