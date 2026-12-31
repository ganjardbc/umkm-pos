<template>
  <div
    class="w-full flex-1 flex flex-col gap-2"
    :class="{
      'flex-col xl:flex-row': props.variant !== 'vertical',
      'flex-col': props.variant === 'vertical',
    }"
  >
    <div
      class="flex flex-col gap-0.5"
      :class="{
        'w-full xl:w-95': props.variant !== 'vertical',
        'w-full': props.variant === 'vertical',
      }"
    >
      <slot name="label">
        <label for="name" class="text-sm text-gray-500 font-semibold">
          {{ props.label || '-' }}

          <span v-if="props.isOptional" class="text-xs font-normal text-gray-400">
            (opsional)
          </span>
        </label>
      </slot>

      <slot
        v-if="props.hint || $slots.hint"
        name="hint"
      >
        <div class="text-xs text-gray-400">
          {{ props.hint }}
        </div>
      </slot>
    </div>

    <div
      class="flex-1 flex flex-col gap-1.5"
      :class="{ 'ui-form-group--invalid': Boolean(props.error) }"
    >
      <slot />

      <slot
        v-if="props.error || $slots.error"
        name="error"
      >
        <div class="flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
          <i class="pi pi-exclamation-circle text-xs! shrink-0" aria-hidden="true" />
          <span>{{ props.error }}</span>
        </div>
      </slot>
    </div>
  </div>
</template>
<script setup lang="ts">
const props = defineProps<{
  label?: string;
  error?: string;
  hint?: string;
  isOptional?: boolean;
  isRequired?: boolean;
  variant?: string;
}>();
</script>
<style scoped>
.ui-form-group--invalid :deep(.p-inputtext),
.ui-form-group--invalid :deep(.p-textarea),
.ui-form-group--invalid :deep(.p-select),
.ui-form-group--invalid :deep(.p-inputnumber-input),
.ui-form-group--invalid :deep(.p-password-input) {
  border-color: var(--p-red-500, #ef4444) !important;
}
</style>
