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
            {{ sortedItems.length }} produk · {{ formatNumber(totalQty) }} item terjual
          </p>
          <p v-else class="text-xs text-gray-500 dark:text-gray-400">
            Ranking produk berdasarkan performa penjualan.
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
            aria-label="Urutkan produk"
          />

          <Button
            v-if="canExport && hasData"
            severity="secondary"
            variant="outlined"
            size="small"
            icon="pi pi-download"
            aria-label="Ekspor produk terlaris"
            class="h-[39px]! w-[39px]! shrink-0"
            :loading="isExporting"
            :disabled="isExporting"
            @click="handleExport"
          />
        </div>
      </div>

      <!-- Loading State -->
      <ChartLoadingState v-if="loading" message="Memuat produk terlaris..." />

      <!-- Error State -->
      <ChartErrorState v-else-if="error" :error="error" @retry="emit('retry')" />

      <!-- Leaderboard List -->
      <div v-else-if="hasData" class="space-y-3">
        <div
          v-for="(item, index) in sortedItems"
          :key="item.product_id || `${item.product_name}-${index}`"
          class="space-y-1.5"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                class="w-7 h-7 shrink-0 rounded-lg inline-flex items-center justify-center text-xs font-extrabold tabular-nums"
                :class="rankBadgeClass(index)"
              >
                {{ index + 1 }}
              </span>
              <div class="min-w-0 flex-1">
                <div
                  class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate"
                  :title="item.product_name"
                >
                  {{ item.product_name }}
                </div>
                <div class="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                  <template v-if="sortBy === 'qty'">
                    {{ formatCurrency(item.total_revenue) }} · {{ sharePercent(item) }}%
                  </template>
                  <template v-else>
                    {{ formatNumber(item.total_qty) }} terjual · {{ sharePercent(item) }}%
                  </template>
                </div>
              </div>
            </div>

            <div class="text-right shrink-0 tabular-nums">
              <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50">
                {{ sortBy === 'qty' ? `${formatNumber(item.total_qty)} item` : formatCurrency(item.total_revenue) }}
              </div>
            </div>
          </div>

          <div class="pl-9.5">
            <div class="h-1.5 w-full rounded-full bg-gray-100 dark:bg-dark overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="barClass(index)"
                :style="{ width: `${barPercent(item)}%` }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <ChartEmptyState
        v-else
        icon="pi-chart-bar"
        message="Belum ada penjualan produk pada rentang ini"
        class="py-12"
      />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth';
import { EXPORT } from '@/modules/reports/services/rbac.ts';
import type { TopProductItem } from '../types/reports';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import ChartLoadingState from './ChartLoadingState.vue';
import ChartErrorState from './ChartErrorState.vue';
import ChartEmptyState from './ChartEmptyState.vue';
import { exportTopProducts } from '@/modules/reports/services/api.ts';
import { downloadFile } from '@umkm-pos/ui/helpers/download';
import { showToast } from '@umkm-pos/ui/helpers/toast';

type SortMode = 'qty' | 'revenue';

interface Props {
  data: TopProductItem[] | null;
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
  { label: 'Terlaris', value: 'qty' },
  { label: 'Pendapatan', value: 'revenue' },
];
const sortBy = ref<SortMode>('qty');
const isExporting = ref(false);

const outlet = getOutlet();
const canExport = isHasPermission(EXPORT);

const hasData = computed(() => Boolean(props.data && props.data.length > 0));

const sortedItems = computed(() => {
  if (!props.data || props.data.length === 0) return [];
  return [...props.data].sort((a, b) => {
    if (sortBy.value === 'revenue') {
      return Number(b.total_revenue || 0) - Number(a.total_revenue || 0);
    }
    return Number(b.total_qty || 0) - Number(a.total_qty || 0);
  });
});

const totalQty = computed(() =>
  sortedItems.value.reduce((sum, item) => sum + Number(item.total_qty || 0), 0),
);

const totalRevenue = computed(() =>
  sortedItems.value.reduce((sum, item) => sum + Number(item.total_revenue || 0), 0),
);

const maxMetricValue = computed(() => {
  if (!sortedItems.value.length) return 0;
  return sortBy.value === 'revenue'
    ? Number(sortedItems.value[0].total_revenue || 0)
    : Number(sortedItems.value[0].total_qty || 0);
});

const barPercent = (item: TopProductItem): number => {
  const max = maxMetricValue.value;
  if (max <= 0) return 0;
  const val = sortBy.value === 'revenue' ? Number(item.total_revenue || 0) : Number(item.total_qty || 0);
  return Math.max(4, Math.round((val / max) * 100));
};

const sharePercent = (item: TopProductItem): number => {
  const total = sortBy.value === 'revenue' ? totalRevenue.value : totalQty.value;
  if (total <= 0) return 0;
  const val = sortBy.value === 'revenue' ? Number(item.total_revenue || 0) : Number(item.total_qty || 0);
  return Math.round((val / total) * 100);
};

const rankBadgeClass = (index: number): string => {
  if (index === 0) return 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300';
  if (index === 1) return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
  if (index === 2) return 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300';
  return 'bg-gray-100 text-gray-500 dark:bg-dark dark:text-gray-400';
};

const barClass = (index: number): string => {
  if (index === 0) return 'bg-primary dark:bg-primary-400';
  if (index <= 2) return 'bg-primary-400 dark:bg-primary-500';
  return 'bg-gray-300 dark:bg-gray-600';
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

    const blob = await exportTopProducts({
      date_from: dateFrom,
      date_to: dateTo,
      outlet_id: outlet?.id,
      limit: 10,
    });
    downloadFile(blob, `Produk_Terlaris_${dateFrom}_${dateTo}.xlsx`);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal ekspor',
      message: error instanceof Error ? error.message : 'Tidak dapat mengunduh produk terlaris.',
    });
  } finally {
    isExporting.value = false;
  }
};
</script>
