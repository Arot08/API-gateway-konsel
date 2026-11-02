<script setup lang="ts">
import { computed } from 'vue';

export interface SelectOption {
  label: string;
  value: string | number;
}

interface Props {
  modelValue: string | number | null;
  options: SelectOption[];
  id?: string;
  label?: string;
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  id: () => `select-${Math.random().toString(36).substring(2, 9)}`,
  label: '',
  placeholder: 'Pilih opsi...',
  error: '',
  hint: '',
  disabled: false,
  required: false,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number): void;
}>();

const selectClasses = computed(() => {
  const base =
    'block w-full rounded-lg border text-sm transition-colors duration-150 py-2 px-3 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed';

  if (props.error) {
    return `${base} border-red-400 focus:border-red-500 focus:ring-red-200`;
  }
  return `${base} border-slate-300 focus:border-blue-500 focus:ring-blue-100`;
});

function onChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  const rawValue = target.value;
  const matchedOpt = props.options.find((opt) => String(opt.value) === rawValue);
  const finalValue = matchedOpt !== undefined ? matchedOpt.value : rawValue;
  emit('update:modelValue', finalValue);
}
</script>

<template>
  <div class="w-full">
    <label
      v-if="label"
      :for="id"
      class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
    >
      {{ label }}
      <span
        v-if="required"
        class="text-red-500 ml-0.5"
      >*</span>
    </label>

    <div class="relative">
      <select
        :id="id"
        :value="modelValue ?? ''"
        :disabled="disabled"
        :required="required"
        :class="selectClasses"
        @change="onChange"
      >
        <option
          v-if="placeholder"
          value=""
          disabled
          :selected="!modelValue"
        >
          {{ placeholder }}
        </option>
        <option
          v-for="opt in options"
          :key="opt.value"
          :value="opt.value"
        >
          {{ opt.label }}
        </option>
      </select>
    </div>

    <p
      v-if="error"
      class="mt-1 text-xs text-red-600 font-medium"
    >
      {{ error }}
    </p>
    <p
      v-else-if="hint"
      class="mt-1 text-xs text-slate-500"
    >
      {{ hint }}
    </p>
  </div>
</template>

