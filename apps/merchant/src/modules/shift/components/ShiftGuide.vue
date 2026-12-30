<template>
  <div class="space-y-2">
    <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
      Cara Kerja Shift
    </div>

    <UiCard>
      <div class="divide-y divide-gray-200 dark:divide-gray-700">
        <div
          v-for="(step, index) in steps"
          :key="step.title"
          class="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div class="w-8 h-8 shrink-0 rounded-full bg-primary-50 dark:bg-dark flex items-center justify-center text-sm font-bold text-primary dark:text-primary-400">
            {{ index + 1 }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-semibold text-gray-900 dark:text-gray-50">
              {{ step.title }}
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              {{ step.description }}
            </div>
          </div>
        </div>
      </div>
    </UiCard>
  </div>
</template>

<script setup lang="ts">
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

const steps = [
  { title: 'Buka kasir', description: 'Hitung uang di laci, lalu isi sebagai kas awal.' },
  { title: 'Berjualan', description: 'Catat uang keluar dan masuk di Kas Laci.' },
  { title: 'Tutup kasir', description: 'Hitung ulang uang di laci, lalu lihat selisihnya.' },
];
</script>
