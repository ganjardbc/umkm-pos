<template>
  <div class="w-full flex flex-col justify-center items-center py-16">
    <div class="text-center">
      <slot name="icon">
        <div
          class="w-32 h-32 mx-auto mb-5 flex items-center justify-center rounded-full dark:bg-white/10!"
          :class="tones[severity].bg"
        >
          <i class="text-6xl!" :class="[icon || 'pi pi-info-circle', tones[severity].fg]" aria-hidden="true"></i>
        </div>
      </slot>

      <slot name="title">
        <h2 class="text-lg font-bold mb-2">{{ title }}</h2>
      </slot>

      <slot name="description">
        <p v-if="description" class="text-sm text-gray-500 dark:text-gray-400">{{ description }}</p>
      </slot>

      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  icon?: string;
  title?: string;
  description?: string;
  /** primary: nothing yet. success: all done. info: not used here. warn: needs action. danger: failed. */
  severity?: 'primary' | 'success' | 'info' | 'warn' | 'danger';
}

withDefaults(defineProps<Props>(), {
  title: 'Tidak ada data',
  description: 'Belum ada data yang tersedia untuk ditampilkan.',
  severity: 'primary',
});

const tones = {
  primary: { bg: 'bg-primary-50', fg: 'text-primary dark:text-primary-400' },
  success: { bg: 'bg-green-50', fg: 'text-green-600 dark:text-green-400' },
  info: { bg: 'bg-blue-50', fg: 'text-blue-600 dark:text-blue-400' },
  warn: { bg: 'bg-amber-50', fg: 'text-amber-600 dark:text-amber-400' },
  danger: { bg: 'bg-red-50', fg: 'text-red-600 dark:text-red-400' },
};
</script>
