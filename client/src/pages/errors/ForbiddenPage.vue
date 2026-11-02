<script setup lang="ts">
import { useRouter } from 'vue-router';
import BaseButton from '@/components/common/BaseButton.vue';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-vue-next';

const router = useRouter();
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div class="max-w-md w-full text-center bg-white p-8 rounded-2xl border border-slate-200/90 shadow-sm">
      <div class="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
        <ShieldAlert class="w-8 h-8" />
      </div>
      <span class="text-xs font-bold uppercase tracking-widest text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
        Akses Ditolak (403)
      </span>
      <h1 class="text-xl font-bold text-slate-900 mt-3 tracking-tight">
        Hak Akses Tidak Mencukupi
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
        Peran (Role) atau izin (Permissions) akun Anda saat ini tidak memiliki kewenangan untuk mengakses halaman ini. Hubungi Super Administrator.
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

