<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AuthLayout from '@/layouts/AuthLayout.vue';
import BaseInput from '@/components/common/BaseInput.vue';
import BaseButton from '@/components/common/BaseButton.vue';
import { useAuthStore } from '@/stores/auth.store';
import authService from '@/services/auth.service';
import { Mail, Lock, AlertCircle, CheckCircle2 } from 'lucide-vue-next';
// import { Info } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();

const identifier = ref('');
const password = ref('');
const loading = ref(false);
const errorMessage = ref<string | null>(null);
const successMessage = ref<string | null>(null);

async function handleLogin() {
  errorMessage.value = null;
  successMessage.value = null;

  if (!identifier.value.trim() || !password.value.trim()) {
    errorMessage.value = 'Silakan isi username/email dan kata sandi Anda.';
    return;
  }

  loading.value = true;
  try {
    const res = await authService.login(identifier.value.trim(), password.value);

    if (res?.data) {
      authStore.setAuth({
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      });

      successMessage.value = 'Autentikasi berhasil. Mengarahkan ke Dashboard...';
      setTimeout(() => {
        router.push('/dashboard');
      }, 700);
    }
  } catch (err: any) {
    errorMessage.value =
      err?.message || 'Gagal terhubung ke layanan autentikasi API Gateway. Pastikan server aktif.';
  } finally {
    loading.value = false;
  }
}

// function fillDefaultAdmin() {
//   identifier.value = 'admin@konselkab.go.id';
//   password.value = 'AdminKonsel2026!';
// }
</script>

<template>
  <AuthLayout>
    <div class="space-y-6">
      <div class="border-b border-slate-100 pb-4">
        <h2 class="text-lg font-bold text-slate-900 tracking-tight">
          Masuk ke Dashboard
        </h2>
        <p class="text-xs text-slate-500 mt-1">
          Gunakan akun terdaftar untuk mengelola aplikasi dan integrasi SISKEUDES.
        </p>
      </div>

      <!-- Alert Error -->
      <div
        v-if="errorMessage"
        class="p-3 rounded-lg bg-red-50 border border-red-200/90 text-red-700 text-xs flex items-start gap-2.5"
      >
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
        <span class="leading-relaxed">{{ errorMessage }}</span>
      </div>

      <!-- Alert Success -->
      <div
        v-if="successMessage"
        class="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2"
      >
        <CheckCircle2 class="w-4 h-4 shrink-0 text-emerald-600" />
        <span>{{ successMessage }}</span>
      </div>

      <!-- Login Form -->
      <form
        class="space-y-4"
        @submit.prevent="handleLogin"
      >
        <BaseInput
          v-model="identifier"
          label="Email atau Username"
          type="text"
          placeholder="contoh: admin@konselkab.go.id"
          required
          autocomplete="username"
        >
          <template #prefix>
            <Mail class="w-4 h-4" />
          </template>
        </BaseInput>

        <BaseInput
          v-model="password"
          label="Kata Sandi"
          type="password"
          placeholder="••••••••••••"
          required
          autocomplete="current-password"
        >
          <template #prefix>
            <Lock class="w-4 h-4" />
          </template>
        </BaseInput>

        <BaseButton
          type="submit"
          variant="primary"
          class="w-full mt-2"
          :loading="loading"
        >
          Masuk Sekarang
        </BaseButton>
      </form>

      <!-- Default Credential Helper (Development Guide) -->
      <!-- <div class="pt-4 border-t border-slate-100">
        <div class="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
          <div class="flex items-center justify-between text-slate-700 font-semibold">
            <span class="flex items-center gap-1.5">
              <Info class="w-3.5 h-3.5 text-blue-600" />
              Kredensial Default Seeding:
            </span>
            <button
              type="button"
              class="text-blue-600 hover:text-blue-700 font-medium text-[11px] underline"
              @click="fillDefaultAdmin"
            >
              Gunakan Akun Ini
            </button>
          </div>
          <p class="text-[11px] text-slate-500 font-mono">
            Email: admin@konselkab.go.id<br>
            Sandi: AdminKonsel2026!
          </p>
        </div>
      </div> -->
    </div>
  </AuthLayout>
</template>
