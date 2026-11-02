<script setup lang="ts">
import { Shield, Lock } from 'lucide-vue-next';
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col justify-between py-10 px-4 sm:px-6 lg:px-8">
    <div class="sm:mx-auto sm:w-full sm:max-w-md text-center">
      <!-- Logo Branding -->
      <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-900 text-blue-400 shadow-md ring-4 ring-slate-100 mb-4">
        <Shield class="w-8 h-8" />
      </div>

      <h1 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
        KABUPATEN KONAWE SELATAN
      </h1>
      <p class="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
        Portal API Gateway & Integrasi Sistem Keuangan Desa (SISKEUDES)
      </p>
    </div>

    <!-- Main Auth Card Slot -->
    <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div class="bg-white py-8 px-6 sm:px-10 shadow-sm border border-slate-200/90 rounded-2xl">
        <slot />
      </div>
    </div>

    <!-- Footer Notice -->
    <div class="text-center text-xs text-slate-400 flex items-center justify-center gap-1.5 mt-8">
      <Lock class="w-3.5 h-3.5 text-slate-400" />
      <span>Akses Terbatas Khusus Administrator & Operator Resmi Pemkab Konawe Selatan</span>
    </div>
  </div>
</template>

