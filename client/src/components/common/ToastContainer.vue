<script setup lang="ts">
import { useNotificationStore } from '@/stores/notification.store';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-vue-next';

const notificationStore = useNotificationStore();
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none select-none"
      aria-live="polite"
    >
      <TransitionGroup
        enter-active-class="transform ease-out duration-200 transition"
        enter-from-class="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
        enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
        leave-active-class="transition ease-in duration-150"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-for="toast in notificationStore.toasts"
          :key="toast.id"
          :class="[
            'pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg text-xs backdrop-blur-xs',
            toast.type === 'success'
              ? 'bg-white border-emerald-200 text-slate-800 ring-1 ring-emerald-500/10'
              : toast.type === 'error'
                ? 'bg-white border-red-200 text-slate-800 ring-1 ring-red-500/10'
                : toast.type === 'warning'
                  ? 'bg-white border-amber-200 text-slate-800 ring-1 ring-amber-500/10'
                  : 'bg-white border-blue-200 text-slate-800 ring-1 ring-blue-500/10',
          ]"
        >
          <!-- Icons -->
          <CheckCircle2
            v-if="toast.type === 'success'"
            class="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
          />
          <AlertCircle
            v-else-if="toast.type === 'error'"
            class="w-5 h-5 text-red-600 shrink-0 mt-0.5"
          />
          <AlertTriangle
            v-else-if="toast.type === 'warning'"
            class="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
          />
          <Info
            v-else
            class="w-5 h-5 text-blue-600 shrink-0 mt-0.5"
          />

          <div class="flex-1 min-w-0">
            <h4 class="font-bold text-slate-900 leading-tight">
              {{ toast.title }}
            </h4>
            <p
              v-if="toast.message"
              class="text-slate-600 mt-1 leading-relaxed"
            >
              {{ toast.message }}
            </p>
          </div>

          <button
            type="button"
            class="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors"
            @click="notificationStore.removeToast(toast.id)"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
