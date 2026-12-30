<template>
  <div class="flex items-center justify-center py-12" style="min-height: 220px">
    <div class="flex flex-col items-center gap-3">
      <i class="pi pi-spin pi-spinner text-3xl text-primary dark:text-primary-400" />
      <p class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ message }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  message?: string;
}

withDefaults(defineProps<Props>(), {
  message: 'Memuat data...',
});
</script>
