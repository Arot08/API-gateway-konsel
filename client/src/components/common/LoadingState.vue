<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next';

interface Props {
  message?: string;
  subMessage?: string;
}

withDefaults(defineProps<Props>(), {
  message: 'Memuat data...',
  subMessage: 'Mohon tunggu sejenak sementara data sedang diambil.',
});
</script>

<template>
  <div class="flex flex-col items-center justify-center p-8 text-center min-h-[220px]">
    <div class="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
      <Loader2 class="w-5 h-5 animate-spin" />
    </div>
    <h4 class="text-sm font-semibold text-slate-800">
      {{ message }}
    </h4>
    <p
      v-if="subMessage"
      class="text-xs text-slate-500 mt-1 max-w-sm"
    >
      {{ subMessage }}
    </p>
  </div>
</template>

