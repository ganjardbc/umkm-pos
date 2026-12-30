<template>
  <label
    class="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-700 dark:bg-dark-secondary"
    :class="disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'"
  >
    <div class="min-w-0 flex-1 space-y-0.5">
      <div class="text-sm font-semibold text-gray-900 dark:text-gray-50">
        {{ title }}
      </div>
      <div v-if="description" class="text-xs text-gray-500 dark:text-gray-400">
        {{ description }}
      </div>
    </div>

    <ToggleSwitch
      v-if="name"
      :name="name"
      :disabled="disabled"
      class="shrink-0"
    />
    <ToggleSwitch
      v-else
      v-model="model"
      :disabled="disabled"
      class="shrink-0"
    />
  </label>
</template>

<script setup lang="ts">
import ToggleSwitch from 'primevue/toggleswitch';

const model = defineModel<boolean>({ default: false });

defineProps<{
  title: string;
  description?: string;
  /** Optional field name when used inside PrimeVue <Form>. */
  name?: string;
  disabled?: boolean;
}>();
</script>
