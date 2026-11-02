<script setup lang="ts">
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import { useAuthStore } from '@/stores/auth.store';
import { Server } from 'lucide-vue-next';

const authStore = useAuthStore();

const systemRoles = [
  {
    name: 'SUPER_ADMIN',
    description: 'Administrator Tertinggi Sistem Gateway',
    permissions: [
      'siskeudes:wilayah:read',
      'siskeudes:apbdes:read',
      'siskeudes:spp:read',
      'gateway:apps:manage',
    ],
  },
  {
    name: 'ADMIN_OPD',
    description: 'Administrator Organisasi Perangkat Daerah',
    permissions: ['siskeudes:wilayah:read', 'gateway:apps:manage'],
  },
  {
    name: 'AUDITOR',
    description: 'Inspektorat / Auditor Pengawas Keuangan',
    permissions: [
      'siskeudes:wilayah:read',
      'siskeudes:apbdes:read',
      'siskeudes:spp:read',
    ],
  },
];
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="pb-4 border-b border-slate-200">
        <div class="flex items-center gap-2 mb-1">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-800">
            Tata Kelola & Identitas
          </span>
        </div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
          Pengguna & Hak Akses Berbasis Peran (RBAC)
        </h1>
        <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
          Inspeksi profil sesi pengguna aktif, matriks peran sistem, dan status delegasi microservice pengguna.
        </p>
      </div>

      <!-- Current User Profile Inspector -->
      <BaseCard
        title="Profil Akun Pengguna Aktif"
        subtitle="Informasi sesi terverifikasi melalui token JWT Bearer"
      >
        <div
          v-if="authStore.user"
          class="space-y-4"
        >
          <div class="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div class="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-base shadow-2xs">
              {{ (authStore.user.fullName || 'A')[0] }}
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-bold text-slate-900 truncate">
                {{ authStore.user.fullName }}
              </h3>
              <p class="text-xs text-slate-500 font-mono">
                {{ authStore.user.email }} (username: {{ authStore.user.username || '-' }})
              </p>
              <div class="flex items-center gap-2 mt-2">
                <span
                  v-for="r in authStore.user.roles"
                  :key="r"
                  class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700"
                >
                  {{ r }}
                </span>
                <span class="text-[11px] text-slate-400">ID: {{ authStore.user.id }}</span>
              </div>
            </div>
          </div>

          <!-- Granted Permissions -->
          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Daftar Izin & Wewenang (Permissions Claim)
            </label>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="perm in authStore.userPermissions"
                :key="perm"
                class="px-2.5 py-1 rounded-md text-xs font-mono font-medium bg-emerald-50 text-emerald-800 border border-emerald-200"
              >
                {{ perm }}
              </span>
            </div>
          </div>
        </div>
      </BaseCard>

      <!-- Roles & Permissions Matrix -->
      <BaseCard title="Matriks Hak Akses & Peran Sistem (Prisma RBAC)">
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600">
              <tr>
                <th class="px-4 py-3 w-44">
                  Nama Peran (Role)
                </th>
                <th class="px-4 py-3">
                  Deskripsi Kewenangan
                </th>
                <th class="px-4 py-3">
                  Izin Akses Default
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="role in systemRoles"
                :key="role.name"
                class="hover:bg-slate-50/70"
              >
                <td class="px-4 py-3 font-bold text-slate-900 font-mono">
                  <span class="bg-slate-100 px-2 py-0.5 rounded">{{ role.name }}</span>
                </td>
                <td class="px-4 py-3 text-slate-600">
                  {{ role.description }}
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-1">
                    <span
                      v-for="p in role.permissions"
                      :key="p"
                      class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      {{ p }}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCard>

      <!-- Microservice Architecture Notice -->
      <BaseCard title="Status Arsitektur Microservice Pengguna">
        <div class="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
          <Server class="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
          <div class="space-y-1">
            <h4 class="font-bold text-slate-900">
              Delegasi Reverse Proxy /api/v1/users:
            </h4>
            <p>
              Pada gateway backend, rute <code class="bg-white px-1 py-0.5 rounded font-mono">/api/v1/users</code> dikonfigurasi pada reverse proxy <code class="font-mono">gateway.config.ts</code> menuju target <code class="bg-white px-1 py-0.5 rounded font-mono">http://localhost:3002</code>.
            </p>
            <p class="text-slate-500">
              Operasi autentikasi login, profil, dan token dikelola secara mandiri oleh backend internal gateway pada tabel <code class="font-mono">users</code> database MySQL.
            </p>
          </div>
        </div>
      </BaseCard>
    </div>
  </DashboardLayout>
</template>
