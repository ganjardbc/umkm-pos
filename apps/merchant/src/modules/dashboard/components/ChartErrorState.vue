<template>
  <div class="flex items-center justify-center py-12" style="min-height: 220px">
    <div class="flex flex-col items-center gap-3 text-center max-w-sm px-4">
      <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400 flex items-center justify-center">
        <i class="pi pi-exclamation-triangle text-xl!" />
      </div>
      <p class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ error }}</p>
      <Button
        label="Coba Lagi"
        icon="pi pi-refresh"
        severity="secondary"
        variant="outlined"
        size="small"
        @click="$emit('retry')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  error: string;
}

defineProps<Props>();

defineEmits<{
  retry: [];
}>();
</script>
