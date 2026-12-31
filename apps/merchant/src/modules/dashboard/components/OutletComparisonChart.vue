<template>
  <UiCard class="h-full">
    <div class="space-y-4">
      <!-- Header -->
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-0.5 min-w-0">
          <h3 class="text-base font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ title }}
          </h3>
          <p v-if="hasData" class="text-xs text-gray-500 dark:text-gray-400">
            {{ sortedItems.length }} outlet · {{ formatCurrency(totalRevenue) }} total
          </p>
          <p v-else class="text-xs text-gray-500 dark:text-gray-400">
            Perbandingan kontribusi pendapatan & transaksi antar outlet.
          </p>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <SelectButton
            v-if="hasData"
            v-model="sortBy"
            :options="sortModes"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            size="small"
            aria-label="Urutkan outlet"
          />

          <Button
            v-if="canExport && hasData"
            severity="secondary"
            variant="outlined"
            size="small"
            icon="pi pi-download"
            aria-label="Ekspor perbandingan outlet"
            class="h-[39px]! w-[39px]! shrink-0"
            :loading="isExporting"
            :disabled="isExporting"
            @click="handleExport"
          />
        </div>
      </div>

      <!-- Loading State -->
      <ChartLoadingState v-if="loading" message="Memuat perbandingan outlet..." />

      <!-- Error State -->
      <ChartErrorState v-else-if="error" :error="error" @retry="emit('retry')" />

      <!-- Outlet Comparison Rows -->
      <div v-else-if="hasData" class="space-y-3">
        <div
          v-for="(item, index) in sortedItems"
          :key="item.outlet_id || item.outlet_name"
          class="rounded-xl border p-3.5 space-y-2.5 transition-colors"
          :class="
            item.outlet_id === activeOutletId
              ? 'border-primary-200 bg-primary-25 dark:border-primary-800 dark:bg-primary-900/40'
              : 'border-gray-200 bg-gray-50/50 dark:border-gray-800 dark:bg-dark'
          "
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
                :class="
                  item.outlet_id === activeOutletId
                    ? 'bg-primary text-white'
                    : 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
                "
              >
                <i class="pi pi-building text-sm!" />
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span
                    class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate"
                    :title="item.outlet_name"
                  >
                    {{ item.outlet_name }}
                  </span>
                  <span
                    v-if="item.outlet_id === activeOutletId"
                    class="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    Aktif
                  </span>
                </div>
                <div class="text-[11px] text-gray-500 dark:text-gray-400">
                  Kontribusi {{ sharePercent(item) }}%
                  <span v-if="index === 0 && sortedItems.length > 1" class="text-primary dark:text-primary-400 font-semibold">
                    · Tertinggi
                  </span>
                </div>
              </div>
            </div>

            <div class="text-right shrink-0 tabular-nums">
              <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50">
                {{ sortBy === 'revenue' ? formatCurrency(item.total_revenue) : `${formatNumber(item.total_transactions)} tx` }}
              </div>
              <div class="text-[11px] text-gray-500 dark:text-gray-400">
                {{ sortBy === 'revenue' ? `${formatNumber(item.total_transactions)} transaksi` : formatCurrency(item.total_revenue) }}
              </div>
            </div>
          </div>

          <div class="h-2 w-full rounded-full bg-gray-200/70 dark:bg-gray-800 overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-300"
              :class="sortBy === 'revenue' ? 'bg-primary dark:bg-primary-400' : 'bg-emerald-500'"
              :style="{ width: `${sharePercent(item)}%` }"
            />
          </div>

          <div class="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
            <span>Rata-rata / transaksi</span>
            <span class="font-semibold text-gray-700 dark:text-gray-300">
              {{ formatCurrency(avgTicket(item)) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <ChartEmptyState
        v-else
        icon="pi-building"
        message="Belum ada data outlet pada rentang ini"
        class="py-12"
      />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth';
import { EXPORT } from '@/modules/reports/services/rbac.ts';
import type { OutletComparisonItem } from '../types/reports';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import ChartLoadingState from './ChartLoadingState.vue';
import ChartErrorState from './ChartErrorState.vue';
import ChartEmptyState from './ChartEmptyState.vue';
import { exportOutletComparison } from '@/modules/reports/services/api.ts';
import { downloadFile } from '@umkm-pos/ui/helpers/download';
import { showToast } from '@umkm-pos/ui/helpers/toast';

type SortMode = 'revenue' | 'transactions';

interface Props {
  data: OutletComparisonItem[] | null;
  loading: boolean;
  error: string | null;
  title: string;
  dateFrom?: string;
  dateTo?: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  retry: [];
}>();

const sortModes: { label: string; value: SortMode }[] = [
  { label: 'Pendapatan', value: 'revenue' },
  { label: 'Transaksi', value: 'transactions' },
];
const sortBy = ref<SortMode>('revenue');
const isExporting = ref(false);

const outlet = getOutlet();
const activeOutletId = computed(() => outlet?.id as string | undefined);
const canExport = isHasPermission(EXPORT);

const hasData = computed(() => Boolean(props.data && props.data.length > 0));

const sortedItems = computed(() => {
  if (!props.data || props.data.length === 0) return [];
  return [...props.data].sort((a, b) => {
    if (sortBy.value === 'transactions') {
      return Number(b.total_transactions || 0) - Number(a.total_transactions || 0);
    }
    return Number(b.total_revenue || 0) - Number(a.total_revenue || 0);
  });
});

const totalRevenue = computed(() =>
  sortedItems.value.reduce((sum, item) => sum + Number(item.total_revenue || 0), 0),
);

const totalTransactions = computed(() =>
  sortedItems.value.reduce((sum, item) => sum + Number(item.total_transactions || 0), 0),
);

const sharePercent = (item: OutletComparisonItem): number => {
  const total = sortBy.value === 'transactions' ? totalTransactions.value : totalRevenue.value;
  if (total <= 0) return 0;
  const val = sortBy.value === 'transactions'
    ? Number(item.total_transactions || 0)
    : Number(item.total_revenue || 0);
  return Math.round((val / total) * 100);
};

const avgTicket = (item: OutletComparisonItem): number => {
  const tx = Number(item.total_transactions || 0);
  return tx > 0 ? Number(item.total_revenue || 0) / tx : 0;
};

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatNumber = (value: number): string =>
  new Intl.NumberFormat('id-ID').format(Number(value || 0));

const handleExport = async () => {
  if (!hasData.value || isExporting.value) return;

  try {
    isExporting.value = true;
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);

    const dateFrom = props.dateFrom || start.toISOString().split('T')[0];
    const dateTo = props.dateTo || end.toISOString().split('T')[0];

    const blob = await exportOutletComparison({
      date_from: dateFrom,
      date_to: dateTo,
      outlet_id: outlet?.id,
    });
    downloadFile(blob, `Perbandingan_Outlet_${dateFrom}_${dateTo}.xlsx`);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal ekspor',
      message: error instanceof Error ? error.message : 'Tidak dapat mengunduh perbandingan outlet.',
    });
  } finally {
    isExporting.value = false;
  }
};
</script>
