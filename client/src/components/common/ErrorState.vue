<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next';
import BaseButton from './BaseButton.vue';

interface Props {
  title?: string;
  message?: string;
  retryable?: boolean;
}

withDefaults(defineProps<Props>(), {
  title: 'Gagal Memuat Data',
  message: 'Terjadi kendala saat mengambil data dari server.',
  retryable: true,
});

defineEmits<{
  (e: 'retry'): void;
}>();
</script>

<template>
  <div class="flex flex-col items-center justify-center p-8 text-center min-h-[220px]">
    <div class="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-3">
      <AlertCircle class="w-6 h-6 stroke-[1.5]" />
    </div>
    <h4 class="text-sm font-semibold text-slate-800">
      {{ title }}
    </h4>
    <p class="text-xs text-red-600/90 mt-1 max-w-sm">
      {{ message }}
    </p>
    <div
      v-if="retryable"
      class="mt-4"
    >
      <BaseButton
        variant="outline"
        size="sm"
        @click="$emit('retry')"
      >
        Coba Lagi
      </BaseButton>
    </div>
  </div>
</template>

