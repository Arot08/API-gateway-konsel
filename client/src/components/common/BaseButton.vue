<script setup lang="ts">
import { computed } from 'vue';
import { Loader2 } from 'lucide-vue-next';

interface Props {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  loading?: boolean;
  iconOnly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  disabled: false,
  loading: false,
  iconOnly: false,
});

const baseClasses =
  'inline-flex items-center justify-center font-medium transition-colors duration-150 rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed select-none';

const sizeClasses = computed(() => {
  if (props.iconOnly) {
    switch (props.size) {
      case 'sm':
        return 'p-1.5 text-xs';
      case 'lg':
        return 'p-3 text-base';
      default:
        return 'p-2 text-sm';
    }
  }

  switch (props.size) {
    case 'sm':
      return 'px-2.5 py-1.5 text-xs gap-1.5';
    case 'lg':
      return 'px-5 py-2.5 text-base gap-2.5';
    default:
      return 'px-3.5 py-2 text-sm gap-2';
  }
});

const variantClasses = computed(() => {
  switch (props.variant) {
    case 'secondary':
      return 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 focus:ring-slate-400 disabled:bg-slate-100 disabled:text-slate-400';
    case 'outline':
      return 'bg-transparent hover:bg-slate-50 text-slate-700 border border-slate-300 focus:ring-blue-500 disabled:border-slate-200 disabled:text-slate-400';
    case 'danger':
      return 'bg-red-600 hover:bg-red-700 text-white shadow-sm focus:ring-red-500 disabled:bg-red-400';
    case 'ghost':
      return 'bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 focus:ring-slate-400 disabled:text-slate-300';
    default:
      return 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm focus:ring-blue-500 disabled:bg-blue-400';
  }
});
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    :class="[baseClasses, sizeClasses, variantClasses]"
    :aria-disabled="disabled || loading"
  >
    <Loader2
      v-if="loading"
      class="w-4 h-4 animate-spin shrink-0"
    />
    <slot />
  </button>
</template>

