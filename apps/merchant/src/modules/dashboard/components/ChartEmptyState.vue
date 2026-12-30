<template>
  <UiEmptyState :icon="`pi ${icon}`" :title="message" description="" />
</template>

<script setup lang="ts">
interface Props {
  message?: string;
  icon?: string;
}

withDefaults(defineProps<Props>(), {
  message: 'Tidak ada data tersedia',
  icon: 'pi-chart-line',
});
</script>
