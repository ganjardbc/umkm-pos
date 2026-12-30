<template>
  <div class="space-y-3">
    <!-- Loading State -->
    <UiCard v-if="loading">
      <ChartLoadingState message="Memuat ringkasan penjualan..." />
    </UiCard>

    <!-- Error State -->
    <UiCard v-else-if="error">
      <ChartErrorState :error="error" @retry="emit('retry')" />
    </UiCard>

    <!-- KPI Grid -->
    <template v-else-if="data">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <h3 class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ title }}
          </h3>
          <span
            v-if="data.total_days"
            class="shrink-0 rounded-full bg-gray-100 dark:bg-dark-secondary border border-gray-200 dark:border-gray-800 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300"
          >
            {{ data.total_days }} hari
          </span>
        </div>

        <Button
          v-if="canExport"
          severity="secondary"
          variant="outlined"
          size="small"
          icon="pi pi-download"
          label="Ekspor"
          :loading="isExporting"
          :disabled="isExporting"
          @click="handleExport"
        />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div
          v-for="item in metrics"
          :key="item.label"
          class="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dark-secondary p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm"
        >
          <div class="flex items-start justify-between gap-3">
            <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {{ item.label }}
            </span>
            <div
              class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
              :class="item.badgeClass"
            >
              <i :class="['pi', item.icon, 'text-sm!']" />
            </div>
          </div>

          <div class="space-y-0.5 min-w-0">
            <div
              class="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums truncate"
              :class="item.valueClass"
              :title="item.value"
            >
              {{ item.value }}
            </div>
            <p class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
              {{ item.hint }}
            </p>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth';
import { EXPORT } from '@/modules/reports/services/rbac.ts';
import type { SalesSummaryResponse } from '../types/reports';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import ChartLoadingState from './ChartLoadingState.vue';
import ChartErrorState from './ChartErrorState.vue';
import { exportSummary } from '@/modules/reports/services/api.ts';
import { downloadFile } from '@umkm-pos/ui/helpers/download';
import { showToast } from '@umkm-pos/ui/helpers/toast';

interface Props {
  data: SalesSummaryResponse['data'] | null;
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

const isExporting = ref(false);
const outlet = getOutlet();
const canExport = isHasPermission(EXPORT);

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatNumber = (value: number): string =>
  new Intl.NumberFormat('id-ID').format(Number(value || 0));

const avgOrderValue = computed(() => {
  const sales = Number(props.data?.total_sales || 0);
  const tx = Number(props.data?.total_transactions || 0);
  return tx > 0 ? sales / tx : 0;
});

const metrics = computed(() => {
  const d = props.data;
  if (!d) return [];

  const days = Number(d.total_days || 0);
  const avgTx = Number(d.avg_daily_transactions || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });

  return [
    {
      label: 'Total Penjualan',
      value: formatCurrency(d.total_sales),
      hint: days ? `Akumulasi ${days} hari` : 'Total omzet periode',
      icon: 'pi-wallet',
      badgeClass: 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200',
      valueClass: 'text-gray-900 dark:text-gray-50',
    },
    {
      label: 'Total Transaksi',
      value: formatNumber(d.total_transactions),
      hint: `Rata-rata ${avgTx} transaksi / hari`,
      icon: 'pi-shopping-cart',
      badgeClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
      valueClass: 'text-gray-900 dark:text-gray-50',
    },
    {
      label: 'Rata-rata / Transaksi',
      value: formatCurrency(avgOrderValue.value),
      hint: 'Nilai belanja per transaksi',
      icon: 'pi-receipt',
      badgeClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
      valueClass: 'text-gray-900 dark:text-gray-50',
    },
    {
      label: 'Rata-rata / Hari',
      value: formatCurrency(d.avg_daily_sales),
      hint: 'Omzet harian rata-rata',
      icon: 'pi-chart-line',
      badgeClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
      valueClass: 'text-gray-900 dark:text-gray-50',
    },
  ];
});

const handleExport = async () => {
  if (!props.data || isExporting.value) return;

  try {
    isExporting.value = true;
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);

    const dateFrom = props.dateFrom || props.data.date_from || start.toISOString().split('T')[0];
    const dateTo = props.dateTo || props.data.date_to || end.toISOString().split('T')[0];

    const blob = await exportSummary({
      date_from: dateFrom,
      date_to: dateTo,
      outlet_id: outlet?.id,
    });
    downloadFile(blob, `Ringkasan_Penjualan_${dateFrom}_${dateTo}.xlsx`);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal ekspor',
      message: error instanceof Error ? error.message : 'Tidak dapat mengunduh ringkasan penjualan.',
    });
  } finally {
    isExporting.value = false;
  }
};
</script>
