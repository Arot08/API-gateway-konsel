<script setup lang="ts">
import BaseModal from './BaseModal.vue';
import BaseButton from './BaseButton.vue';
import { AlertTriangle, Info } from 'lucide-vue-next';

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

withDefaults(defineProps<Props>(), {
  confirmText: 'Ya, Lanjutkan',
  cancelText: 'Batal',
  variant: 'danger',
  loading: false,
});

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

function onCancel() {
  emit('update:open', false);
  emit('cancel');
}

function onConfirm() {
  emit('confirm');
}
</script>

<template>
  <BaseModal
    :open="open"
    size="sm"
    @update:open="$emit('update:open', $event)"
  >
    <div class="flex items-start gap-3.5">
      <div
        :class="[
          'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
          variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600',
        ]"
      >
        <AlertTriangle
          v-if="variant === 'danger'"
          class="w-5 h-5"
        />
        <Info
          v-else
          class="w-5 h-5"
        />
      </div>
      <div>
        <h4 class="text-base font-semibold text-slate-900 leading-snug">
          {{ title }}
        </h4>
        <p class="text-xs text-slate-600 mt-1.5 leading-relaxed">
          {{ message }}
        </p>
      </div>
    </div>

    <template #footer>
      <BaseButton
        variant="outline"
        size="sm"
        :disabled="loading"
        @click="onCancel"
      >
        {{ cancelText }}
      </BaseButton>
      <BaseButton
        :variant="variant"
        size="sm"
        :loading="loading"
        @click="onConfirm"
      >
        {{ confirmText }}
      </BaseButton>
    </template>
  </BaseModal>
</template>

