<template>
  <UiCard class="transition-shadow hover:shadow-md">
    <div class="flex items-start gap-3.5">
      <div
        class="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center"
        :class="badgeClass"
      >
        <i :class="['pi', icon, 'text-lg!']" />
      </div>

      <div class="min-w-0 flex-1">
        <h3 class="text-sm font-bold text-gray-900 dark:text-gray-50">
          {{ title }}
        </h3>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
          {{ description }}
        </p>
      </div>

      <Button
        :label="isLoading ? 'Mengunduh...' : 'Unduh'"
        icon="pi pi-download"
        size="small"
        severity="secondary"
        variant="outlined"
        :loading="isLoading"
        :disabled="isLoading || !!error"
        class="shrink-0 whitespace-nowrap"
        @click="handleDownload"
      />
    </div>

    <Message
      v-if="error"
      severity="error"
      size="small"
      variant="simple"
      class="mt-2"
    >
      {{ error }}
    </Message>
  </UiCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Button from 'primevue/button';
import Message from 'primevue/message';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

interface Props {
  title: string;
  description: string;
  icon?: string;
  badgeClass?: string;
  loading?: boolean;
  error?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'pi-file-excel',
  badgeClass: 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200',
  loading: false,
  error: null,
});

const emit = defineEmits<{
  download: [];
}>();

const isLoading = computed(() => props.loading);

const handleDownload = async () => {
  emit('download');
};
</script>
