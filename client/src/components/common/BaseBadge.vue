<script setup lang="ts">
import { computed } from 'vue';

export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'APPROVED'
  | 'PENDING'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'UP'
  | 'DOWN'
  | 'PARTIAL_OUTAGE';

interface Props {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  withDot?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'neutral',
  size: 'md',
  withDot: false,
});

const normalizedVariant = computed(() => {
  switch (props.variant) {
    case 'APPROVED':
    case 'UP':
    case 'success':
      return 'success';
    case 'PENDING':
    case 'PARTIAL_OUTAGE':
    case 'warning':
      return 'warning';
    case 'REJECTED':
    case 'SUSPENDED':
    case 'DOWN':
    case 'danger':
      return 'danger';
    case 'info':
      return 'info';
    default:
      return 'neutral';
  }
});

const badgeClasses = computed(() => {
  const size = props.size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  switch (normalizedVariant.value) {
    case 'success':
      return `bg-emerald-50 text-emerald-700 border border-emerald-200/80 ${size}`;
    case 'warning':
      return `bg-amber-50 text-amber-700 border border-amber-200/80 ${size}`;
    case 'danger':
      return `bg-red-50 text-red-700 border border-red-200/80 ${size}`;
    case 'info':
      return `bg-blue-50 text-blue-700 border border-blue-200/80 ${size}`;
    default:
      return `bg-slate-100 text-slate-700 border border-slate-200 ${size}`;
  }
});

const dotClasses = computed(() => {
  switch (normalizedVariant.value) {
    case 'success':
      return 'bg-emerald-500';
    case 'warning':
      return 'bg-amber-500';
    case 'danger':
      return 'bg-red-500';
    case 'info':
      return 'bg-blue-500';
    default:
      return 'bg-slate-400';
  }
});
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 font-medium rounded-full tracking-wide select-none',
      badgeClasses,
    ]"
  >
    <span
      v-if="withDot"
      :class="['w-1.5 h-1.5 rounded-full shrink-0', dotClasses]"
      aria-hidden="true"
    />
    <slot />
  </span>
</template>

