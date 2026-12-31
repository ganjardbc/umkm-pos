<template>
  <UiCard>
    <div class="space-y-4">
      <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        Ringkasan Arus Kas
      </h2>

      <!-- Primary status / difference banner -->
      <div
        v-if="shift.status === 'open'"
        class="rounded-xl px-4 py-3 flex items-center gap-2 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
      >
        <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
        <span class="text-sm font-semibold">Shift sedang berjalan</span>
      </div>
      <div
        v-else-if="differenceSeverity(shift.cash_difference)"
        class="rounded-xl px-4 py-3 flex items-center justify-between gap-2"
        :class="diffBannerClass"
      >
        <span class="text-sm font-bold">{{ differenceLabel(shift.cash_difference) }}</span>
        <span class="text-lg font-extrabold tabular-nums">{{ differenceDisplay(shift.cash_difference) }}</span>
      </div>
      <div
        v-else
        class="rounded-xl border border-gray-200/80 dark:border-white/10 px-4 py-3 bg-gray-50 text-gray-600 dark:bg-white/5 dark:text-gray-300"
      >
        <span class="text-xs font-medium">Tanpa catatan selisih kas</span>
      </div>

      <!-- 2-Column Highlight Figures -->
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-dark p-3 space-y-1">
          <div class="text-[11px] font-medium text-gray-500 dark:text-gray-400">
            {{ shift.status === 'open' ? 'Kas Berjalan' : 'Kas Seharusnya' }}
          </div>
          <div class="text-base font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
            {{ formatCash(expectedDisplay) }}
          </div>
        </div>
        <div class="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-dark p-3 space-y-1">
          <div class="text-[11px] font-medium text-gray-500 dark:text-gray-400">
            Kas Akhir
          </div>
          <div class="text-base font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
            {{ formatCash(shift.closing_cash) }}
          </div>
        </div>
      </div>

      <!-- Receipt-style Cashflow Breakdown -->
      <div class="rounded-xl border border-gray-200/80 dark:border-white/10 p-3.5 space-y-2.5 text-sm">
        <div class="flex items-center justify-between gap-2">
          <span class="text-gray-500 dark:text-gray-400">Kas Awal</span>
          <span class="font-semibold text-gray-900 dark:text-gray-50 tabular-nums">
            {{ formatCash(shift.opening_cash) }}
          </span>
        </div>

        <div v-if="cashSales !== null" class="flex items-center justify-between gap-2">
          <span class="text-gray-500 dark:text-gray-400">Penjualan Tunai</span>
          <span class="font-semibold text-gray-900 dark:text-gray-50 tabular-nums">
            {{ formatCash(cashSales) }}
          </span>
        </div>

        <div class="flex items-center justify-between gap-2">
          <span class="text-gray-500 dark:text-gray-400">Kas Masuk</span>
          <span
            class="font-semibold tabular-nums"
            :class="totalIn > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-gray-50'"
          >
            {{ totalIn > 0 ? `+${formatCash(totalIn)}` : formatCash(0) }}
          </span>
        </div>

        <div class="flex items-center justify-between gap-2">
          <span class="text-gray-500 dark:text-gray-400">Kas Keluar</span>
          <span
            class="font-semibold tabular-nums"
            :class="totalOut > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50'"
          >
            {{ totalOut > 0 ? `−${formatCash(totalOut)}` : formatCash(0) }}
          </span>
        </div>

        <div class="border-b border-dashed border-gray-300 dark:border-white/15 my-1" />

        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-gray-900 dark:text-gray-50">
            {{ shift.status === 'open' ? 'Kas Berjalan' : 'Kas Seharusnya' }}
          </span>
          <span class="font-bold text-gray-900 dark:text-gray-50 tabular-nums">
            {{ formatCash(expectedDisplay) }}
          </span>
        </div>

        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-gray-900 dark:text-gray-50">Kas Akhir</span>
          <span class="font-bold text-gray-900 dark:text-gray-50 tabular-nums">
            {{ formatCash(shift.closing_cash) }}
          </span>
        </div>
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import {
  calcCashSales,
  differenceDisplay,
  differenceLabel,
  differenceSeverity,
  formatCash,
} from '@/modules/cash-session/helpers/summary.ts';

const props = defineProps<{
  shift: any;
}>();

const totalIn = computed(() => Number(props.shift?.total_cash_in ?? 0));
const totalOut = computed(() => Number(props.shift?.total_cash_out ?? 0));
const expectedDisplay = computed(() =>
  props.shift?.status === 'open'
    ? (props.shift?.expected_cash_live ?? props.shift?.expected_cash)
    : props.shift?.expected_cash,
);
const cashSales = computed(() =>
  props.shift?.status === 'closed' ? calcCashSales(props.shift) : null,
);

const diffBannerClass = computed(() => {
  const severity = differenceSeverity(props.shift?.cash_difference);
  if (severity === 'success') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
  if (severity === 'warn') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
  }
  if (severity === 'danger') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300';
  }
  return 'bg-gray-50 text-gray-600 dark:bg-white/5 dark:text-gray-300';
});
</script>
