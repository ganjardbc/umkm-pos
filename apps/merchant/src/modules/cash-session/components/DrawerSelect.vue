<template>
  <!-- Nothing to choose with a single drawer. -->
  <Select
    v-if="drawers.length > 1"
    :model-value="drawerId || null"
    :options="drawers"
    option-label="name"
    option-value="id"
    placeholder="Pilih laci kasir"
    aria-label="Laci kasir"
    :loading="choosing"
    :disabled="choosing"
    @update:model-value="onChoose"
  >
    <template #option="{ option }">
      <div class="min-w-0">
        <div class="text-sm font-semibold truncate">{{ option.name }}</div>
        <div v-if="cashSessionRequired" class="text-xs text-gray-500 dark:text-gray-400 truncate">
          {{ option.is_open ? `Dibuka ${option.opened_by_name || '-'}` : 'Belum dibuka' }}
        </div>
      </div>
    </template>
  </Select>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';

const emit = defineEmits<{ (e: 'changed'): void }>();

const { drawers, drawerId, cashSessionRequired, chooseDrawer } = useCashSession();
const choosing = ref(false);

const onChoose = async (id: string) => {
  choosing.value = true;
  await chooseDrawer(id);
  choosing.value = false;
  emit('changed');
};
</script>
