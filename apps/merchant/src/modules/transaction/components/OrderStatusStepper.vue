<template>
  <UiCard v-if="currentIdx >= 0">
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Progres Pesanan
        </span>
        <span
          class="text-xs font-bold"
          :class="completedAll ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary dark:text-primary-400'"
        >
          {{ completedAll ? 'Selesai' : `Tahap ${currentIdx + 1} dari ${ORDER_STEPS.length}` }}
        </span>
      </div>

      <div class="grid grid-cols-5 items-start">
        <div
          v-for="(step, idx) in ORDER_STEPS"
          :key="step.status"
          class="relative flex flex-col items-center gap-1.5"
        >
          <!-- Left connector -->
          <div
            v-if="idx > 0"
            class="absolute top-3 left-0 right-1/2 h-0.5"
            :class="completedAll || idx <= currentIdx ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'"
          />
          <!-- Right connector -->
          <div
            v-if="idx < ORDER_STEPS.length - 1"
            class="absolute top-3 left-1/2 right-0 h-0.5"
            :class="completedAll || idx < currentIdx ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-700'"
          />

          <div
            class="relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2"
            :class="
              completedAll || idx < currentIdx
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : idx === currentIdx
                  ? 'bg-primary-50 border-primary text-primary dark:bg-dark dark:border-primary-400 dark:text-primary-400'
                  : 'bg-white border-gray-300 text-gray-400 dark:bg-dark-secondary dark:border-gray-600'
            "
          >
            <i v-if="completedAll || idx < currentIdx" class="pi pi-check text-[10px]!" />
            <span v-else-if="idx === currentIdx" class="w-2 h-2 rounded-full bg-primary dark:bg-primary-400" />
            <span v-else>{{ idx + 1 }}</span>
          </div>

          <span
            class="text-[11px] text-center truncate w-full px-0.5"
            :class="
              completedAll || idx < currentIdx
                ? 'font-semibold text-gray-800 dark:text-gray-200'
                : idx === currentIdx
                  ? 'font-bold text-primary dark:text-primary-400'
                  : 'text-gray-400'
            "
          >
            {{ step.label }}
          </span>
        </div>
      </div>

      <div
        v-if="actionLabel && !completedAll"
        class="pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3"
      >
        <div class="min-w-0">
          <div class="text-xs text-gray-500 dark:text-gray-400">Langkah berikutnya</div>
          <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
            Lanjut ke tahap {{ nextStepLabel }}
          </div>
        </div>
        <Button
          :label="actionLabel"
          size="small"
          :disabled="actionDisabled"
          @click="emit('advance')"
        />
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { ORDER_STEPS, orderStepIndex } from '@/modules/transaction/helpers/order.ts';

const props = defineProps<{
  status?: string | null;
  actionLabel?: string;
  actionDisabled?: boolean;
}>();

const emit = defineEmits<{
  advance: [];
}>();

const currentIdx = computed(() => orderStepIndex(props.status));
const completedAll = computed(() => props.status === 'selesai');
const nextStepLabel = computed(() => ORDER_STEPS[currentIdx.value + 1]?.label ?? 'Selesai');
</script>
