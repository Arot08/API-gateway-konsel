<script setup lang="ts">
import { useRouter } from 'vue-router';
import BaseButton from '@/components/common/BaseButton.vue';
import { ServerCrash, RefreshCw, Home } from 'lucide-vue-next';

const router = useRouter();

function reloadPage() {
  window.location.reload();
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div class="max-w-md w-full text-center bg-white p-8 rounded-2xl border border-slate-200/90 shadow-sm">
      <div class="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
        <ServerCrash class="w-8 h-8" />
      </div>
      <span class="text-xs font-bold uppercase tracking-widest text-red-700 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
        Server Error (500)
      </span>
      <h1 class="text-xl font-bold text-slate-900 mt-3 tracking-tight">
        Kendala Server Backend
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
        Terjadi kesalahan saat memproses permintaan pada server API Gateway atau database SISKEUDES. Silakan muat ulang atau coba beberapa saat lagi.
      </p>

      <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2">
        <BaseButton
          variant="outline"
          size="sm"
          @click="reloadPage"
        >
          <RefreshCw class="w-4 h-4" />
          Muat Ulang
        </BaseButton>
        <BaseButton
          variant="primary"
          size="sm"
          @click="router.push('/dashboard')"
        >
          <Home class="w-4 h-4" />
          Ke Dashboard
        </BaseButton>
      </div>
    </div>
  </div>
</template>
