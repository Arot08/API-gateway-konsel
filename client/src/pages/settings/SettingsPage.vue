<script setup lang="ts">
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';

const appVersion = '1.0.0';
const environment = import.meta.env.MODE;
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="pb-4 border-b border-slate-200">
        <div class="flex items-center gap-2 mb-1">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
            Sistem Informasi
          </span>
        </div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
          Pengaturan & Informasi Sistem
        </h1>
        <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
          Informasi operasional antarmuka dan metadata gateway Pemerintah Kabupaten Konawe Selatan.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <BaseCard title="Metadata Antarmuka Frontend">
          <dl class="divide-y divide-slate-100 text-xs">
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Versi Klien Frontend
              </dt>
              <dd class="text-slate-900 font-semibold font-mono">
                v{{ appVersion }}
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Framework UI
              </dt>
              <dd class="text-slate-900 font-semibold">
                Vue 3 (Composition API) + Tailwind
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Mode Lingkungan
              </dt>
              <dd class="text-slate-900 font-semibold font-mono uppercase">
                {{ environment }}
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Standard Keamanan Kredensial
              </dt>
              <dd class="text-emerald-700 font-semibold">
                Bcrypt / RFC 6749 Compliant
              </dd>
            </div>
          </dl>
        </BaseCard>

        <BaseCard title="Spesifikasi Backend API Gateway">
          <dl class="divide-y divide-slate-100 text-xs">
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Framework Backend
              </dt>
              <dd class="text-slate-900 font-semibold">
                NestJS 12 + TypeScript
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Dokumentasi OpenAPI
              </dt>
              <dd class="text-blue-600 font-mono">
                /docs
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Database Keuangan SISKEUDES
              </dt>
              <dd class="text-slate-900 font-semibold">
                MS SQL Server 2025
              </dd>
            </div>
            <div class="py-2.5 flex justify-between">
              <dt class="text-slate-500 font-medium">
                Database Identitas Operasional
              </dt>
              <dd class="text-slate-900 font-semibold">
                MySQL / Prisma 7
              </dd>
            </div>
          </dl>
        </BaseCard>
      </div>
    </div>
  </DashboardLayout>
</template>
