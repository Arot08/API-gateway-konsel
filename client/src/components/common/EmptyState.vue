<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';

interface Props {
  title?: string;
  description?: string;
}

withDefaults(defineProps<Props>(), {
  title: 'Tidak Ada Data',
  description: 'Belum ada data yang tersedia untuk ditampilkan.',
});
</script>

<template>
  <div class="flex flex-col items-center justify-center p-8 text-center min-h-[220px]">
    <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
      <slot name="icon">
        <Inbox class="w-6 h-6 stroke-[1.5]" />
      </slot>
    </div>
    <h4 class="text-sm font-semibold text-slate-800">
      {{ title }}
    </h4>
    <p class="text-xs text-slate-500 mt-1 max-w-sm">
      {{ description }}
    </p>
    <div
      v-if="$slots.action"
      class="mt-4"
    >
      <slot name="action" />
    </div>
  </div>
</template>

