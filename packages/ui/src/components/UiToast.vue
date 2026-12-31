<template>
  <!-- The default 25rem is wider than a phone and would cut the message off. -->
  <Toast :breakpoints="{ '480px': { width: 'auto', left: '1rem', right: '1rem' } }" />
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useToast } from 'primevue/usetoast';
import { useGlobalToast } from '../composables/useGlobalToast';

const toast = useToast();
const { toastQueue } = useGlobalToast();

watch(
  toastQueue,
  (queue) => {
    if (queue.length > 0) {
      const toastOptions = queue.shift();
      if (toastOptions) {
        toast.add(toastOptions);
      }
    }
  },
  { deep: true }
);
</script>
