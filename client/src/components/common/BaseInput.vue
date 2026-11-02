<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  modelValue: string | number | null;
  id?: string;
  label?: string;
  type?: string;
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  required?: boolean;
  readonly?: boolean;
  autocomplete?: string;
}

const props = withDefaults(defineProps<Props>(), {
  id: () => `input-${Math.random().toString(36).substring(2, 9)}`,
  label: '',
  type: 'text',
  placeholder: '',
  error: '',
  hint: '',
  disabled: false,
  required: false,
  readonly: false,
  autocomplete: 'off',
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'blur', event: FocusEvent): void;
}>();

const inputClasses = computed(() => {
  const base =
    'block w-full rounded-lg border text-sm transition-colors duration-150 py-2 px-3 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed';

  if (props.error) {
    return `${base} border-red-400 focus:border-red-500 focus:ring-red-200`;
  }
  return `${base} border-slate-300 focus:border-blue-500 focus:ring-blue-100`;
});

function onInput(event: Event) {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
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
      <div
        v-if="$slots.prefix"
        class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"
      >
        <slot name="prefix" />
      </div>

      <input
        :id="id"
        :type="type"
        :value="modelValue ?? ''"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :autocomplete="autocomplete"
        :class="[inputClasses, $slots.prefix ? 'pl-9' : '', $slots.suffix ? 'pr-9' : '']"
        @input="onInput"
        @blur="$emit('blur', $event)"
      >

      <div
        v-if="$slots.suffix"
        class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400"
      >
        <slot name="suffix" />
      </div>
    </div>

    <p
      v-if="error"
      class="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium"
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

