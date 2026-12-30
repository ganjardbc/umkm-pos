<template>
  <div class="inline-flex items-center rounded-full border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-dark-secondary p-0.5 shrink-0">
    <button
      type="button"
      :aria-label="decrementLabel"
      :disabled="isDecrementDisabled"
      class="w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      :class="
        removes
          ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40'
          : 'text-gray-700 hover:bg-white dark:text-gray-200 dark:hover:bg-gray-700'
      "
      @click="emit('decrement')"
    >
      <i :class="removes ? 'pi pi-trash' : 'pi pi-minus'" class="text-[11px]!" aria-hidden="true" />
    </button>

    <input
      v-if="editable"
      type="text"
      inputmode="numeric"
      :value="value ?? ''"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-label="inputLabel"
      class="w-12 bg-transparent text-center text-xs font-bold text-gray-900 dark:text-gray-50 placeholder:text-gray-400 focus:outline-none disabled:opacity-50"
      @input="onInput"
    />
    <span
      v-else
      class="min-w-7 text-center text-xs font-bold text-gray-900 dark:text-gray-50 select-none"
    >
      {{ value ?? placeholder }}
    </span>

    <button
      type="button"
      :aria-label="incrementLabel"
      :disabled="isIncrementDisabled"
      class="w-7 h-7 rounded-full flex items-center justify-center text-primary hover:bg-white dark:text-primary-400 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
      @click="emit('increment')"
    >
      <i class="pi pi-plus text-[11px]!" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    value: number | null;
    min?: number;
    max?: number;
    disabled?: boolean;
    disableDecrement?: boolean;
    disableIncrement?: boolean;
    /** When true, decrement renders a trash icon to signal removing the item. */
    removes?: boolean;
    /** When true, the center value is an editable numeric input. */
    editable?: boolean;
    placeholder?: string;
    decrementLabel?: string;
    incrementLabel?: string;
    inputLabel?: string;
  }>(),
  {
    disabled: false,
    disableDecrement: false,
    disableIncrement: false,
    removes: false,
    editable: false,
    placeholder: '—',
    decrementLabel: 'Kurangi jumlah',
    incrementLabel: 'Tambah jumlah',
    inputLabel: 'Jumlah',
  },
);

const emit = defineEmits<{
  decrement: [];
  increment: [];
  'update:value': [value: number | null];
}>();

const isDecrementDisabled = computed(
  () =>
    props.disabled ||
    props.disableDecrement ||
    (!props.removes && props.min !== undefined && props.value !== null && props.value <= props.min),
);

const isIncrementDisabled = computed(
  () =>
    props.disabled ||
    props.disableIncrement ||
    (props.max !== undefined && props.value !== null && props.value >= props.max),
);

const onInput = (event: Event) => {
  const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
  if (raw === '') {
    emit('update:value', null);
    return;
  }
  let parsed = Number(raw);
  if (props.min !== undefined && parsed < props.min) parsed = props.min;
  if (props.max !== undefined && parsed > props.max) parsed = props.max;
  emit('update:value', parsed);
};
</script>
