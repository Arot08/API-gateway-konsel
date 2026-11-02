<script setup lang="ts">
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import BaseCard from '@/components/common/BaseCard.vue';
import { Database, ShieldCheck } from 'lucide-vue-next';

const auditFields = [
  { field: 'id', type: 'BigInt', desc: 'Identifikator unik log transaksi' },
  { field: 'actor_type', type: 'String', desc: 'Kategori pelaku (USER, APP, ANONYMOUS)' },
  { field: 'actor_identifier', type: 'String', desc: 'UUID User atau Client ID aplikasi' },
  { field: 'ip_address', type: 'String', desc: 'Alamat IP sumber pemanggil permintaan' },
  { field: 'http_method', type: 'String', desc: 'Metode HTTP (GET, POST, PATCH, dll)' },
  { field: 'endpoint', type: 'String', desc: 'URI path endpoint yang dipanggil' },
  { field: 'status_code', type: 'Int', desc: 'Kode status respons HTTP (200, 401, 403, 500)' },
  { field: 'latency_ms', type: 'Int', desc: 'Durasi pemrosesan permintaan (milidetik)' },
  { field: 'created_at', type: 'DateTime', desc: 'Stempel waktu perekaman aktivitas' },
];
</script>

<template>
  <DashboardLayout>
    <div class="space-y-6">
      <div class="pb-4 border-b border-slate-200">
        <div class="flex items-center gap-2 mb-1">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-200 text-slate-800">
            Audit Trail
          </span>
        </div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">
          Audit Aktivitas & Riwayat Akses
        </h1>
        <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
          Pencatatan riwayat transaksi API, pemanggilan endpoint, dan mutasi status aplikasi.
        </p>
      </div>

      <!-- Compliance Banner -->
      <div class="p-4 rounded-xl bg-blue-50 border border-blue-200/90 flex items-start gap-3 text-xs text-blue-900 leading-relaxed">
        <ShieldCheck class="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <h4 class="font-bold">
            Standar Kepatuhan Integritas Audit:
          </h4>
          <p class="mt-1 text-blue-800">
            Sistem pencatatan audit log backend menerapkan protokol non-blocking dan <strong>dilarang keras menyimpan password pengguna, access token, refresh token, maupun Client Secret</strong> ke dalam tabel riwayat audit.
          </p>
        </div>
      </div>

      <!-- Active Database Logging Schema -->
      <BaseCard title="Skema Database Perekaman Audit (Tabel audit_logs)">
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 border-b border-slate-200 uppercase font-semibold text-slate-600">
              <tr>
                <th class="px-4 py-2.5 w-48">
                  Nama Kolom (Field)
                </th>
                <th class="px-4 py-2.5 w-32">
                  Tipe Data
                </th>
                <th class="px-4 py-2.5">
                  Deskripsi Fungsi
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr
                v-for="f in auditFields"
                :key="f.field"
                class="hover:bg-slate-50/70"
              >
                <td class="px-4 py-2.5 font-mono font-semibold text-slate-900">
                  {{ f.field }}
                </td>
                <td class="px-4 py-2.5 font-mono text-blue-700 bg-blue-50/40">
                  {{ f.type }}
                </td>
                <td class="px-4 py-2.5 text-slate-600">
                  {{ f.desc }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCard>

      <BaseCard title="Ketersediaan Antarmuka Visualisasi Audit">
        <div class="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed flex items-start gap-3">
          <Database class="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
          <div class="space-y-1.5">
            <h4 class="font-bold text-slate-900">
              Pengambilan Data Log via REST API:
            </h4>
            <p>
              Tabel <code class="bg-white px-1 py-0.5 rounded font-mono">audit_logs</code> pada database MySQL telah siap menampung seluruh aktivitas API. Kontroler REST API untuk penarikan data log audit (<code class="bg-white px-1 py-0.5 rounded font-mono">GET /api/v1/audit-logs</code>) saat ini sedang disiapkan oleh tim backend.
            </p>
            <p class="text-slate-500">
              Sesuai instruksi standar integritas, frontend tidak menampilkan log aktivitas tiruan (*mock log*) sampai endpoint resmi backend aktif.
            </p>
          </div>
        </div>
      </BaseCard>
    </div>
  </DashboardLayout>
</template>
