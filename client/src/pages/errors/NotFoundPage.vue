<script setup lang="ts">
import { useRouter } from 'vue-router';
import BaseButton from '@/components/common/BaseButton.vue';
import { FileQuestion, ArrowLeft, Home } from 'lucide-vue-next';

const router = useRouter();
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div class="max-w-md w-full text-center bg-white p-8 rounded-2xl border border-slate-200/90 shadow-sm">
      <div class="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
        <FileQuestion class="w-8 h-8" />
      </div>
      <span class="text-xs font-bold uppercase tracking-widest text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
        Error 404
      </span>
      <h1 class="text-xl font-bold text-slate-900 mt-3 tracking-tight">
        Halaman Tidak Ditemukan
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
        Halaman atau rute yang Anda tuju tidak tersedia di sistem API Gateway Kabupaten Konawe Selatan.
      </p>

      <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2">
        <BaseButton
          variant="outline"
          size="sm"
          @click="router.back()"
        >
          <ArrowLeft class="w-4 h-4" />
          Kembali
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

