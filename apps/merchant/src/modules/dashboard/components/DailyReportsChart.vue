<template>
  <UiCard>
    <div class="space-y-4">
      <!-- Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="space-y-0.5 min-w-0">
          <h3 class="text-base font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ title }}
          </h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Pergerakan omzet dan jumlah transaksi per hari.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <!-- Mode Toggle -->
          <SelectButton
            v-if="hasData"
            v-model="viewMode"
            :options="viewModes"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            size="small"
            aria-label="Metrik grafik"
          />

          <Button
            v-if="canExport && hasData"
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
      </div>

      <!-- Loading State -->
      <ChartLoadingState v-if="loading" message="Memuat tren harian..." />

      <!-- Error State -->
      <ChartErrorState v-else-if="error" :error="error" @retry="emit('retry')" />

      <!-- Data Content -->
      <template v-else-if="hasData">
        <!-- Quick Insight Strip -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div class="rounded-xl bg-gray-50 dark:bg-dark border border-gray-100 dark:border-gray-800 px-3 py-2.5 min-w-0">
            <div class="text-[11px] font-medium text-gray-500 dark:text-gray-400">
              Total Periode
            </div>
            <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ formatCurrency(insights.totalSales) }}
            </div>
          </div>

          <div class="rounded-xl bg-gray-50 dark:bg-dark border border-gray-100 dark:border-gray-800 px-3 py-2.5 min-w-0">
            <div class="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <i class="pi pi-arrow-up text-[10px]!" />
              <span>Hari Tertinggi</span>
            </div>
            <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ formatCurrency(insights.peak?.total_sales ?? 0) }}
            </div>
            <div v-if="insights.peak" class="text-[10px] text-gray-400 truncate">
              {{ formatShortDate(insights.peak.report_date) }}
            </div>
          </div>

          <div class="rounded-xl bg-gray-50 dark:bg-dark border border-gray-100 dark:border-gray-800 px-3 py-2.5 min-w-0">
            <div class="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <i class="pi pi-arrow-down text-[10px]!" />
              <span>Hari Terendah</span>
            </div>
            <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ formatCurrency(insights.lowest?.total_sales ?? 0) }}
            </div>
            <div v-if="insights.lowest" class="text-[10px] text-gray-400 truncate">
              {{ formatShortDate(insights.lowest.report_date) }}
            </div>
          </div>

          <div class="rounded-xl bg-gray-50 dark:bg-dark border border-gray-100 dark:border-gray-800 px-3 py-2.5 min-w-0">
            <div class="text-[11px] font-medium text-gray-500 dark:text-gray-400">
              Hari Aktif
            </div>
            <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ insights.activeDays }} hari
            </div>
            <div class="text-[10px] text-gray-400 truncate">
              {{ formatNumber(insights.totalTransactions) }} transaksi
            </div>
          </div>
        </div>

        <!-- Legend Indicator -->
        <div class="flex flex-wrap items-center gap-4 text-xs text-gray-600 dark:text-gray-300">
          <span
            v-if="viewMode === 'both' || viewMode === 'revenue'"
            class="inline-flex items-center gap-1.5 font-medium"
          >
            <span class="w-2.5 h-2.5 rounded-full bg-primary" />
            Pendapatan (IDR)
          </span>
          <span
            v-if="viewMode === 'both' || viewMode === 'transactions'"
            class="inline-flex items-center gap-1.5 font-medium"
          >
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Jumlah Transaksi
          </span>
        </div>

        <!-- Chart Canvas -->
        <div class="relative w-full" style="height: 300px;">
          <canvas ref="chartCanvas" />
        </div>
      </template>

      <!-- Empty State -->
      <ChartEmptyState
        v-else
        icon="pi-chart-line"
        message="Belum ada data penjualan pada rentang ini"
        class="py-12"
      />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Chart, registerables } from 'chart.js';
import { getOutlet, isHasPermission } from '@/helpers/auth';
import { EXPORT } from '@/modules/reports/services/rbac.ts';
import type { DailyReportItem } from '../types/reports';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import ChartLoadingState from './ChartLoadingState.vue';
import ChartErrorState from './ChartErrorState.vue';
import ChartEmptyState from './ChartEmptyState.vue';
import { exportDailyReports } from '@/modules/reports/services/api.ts';
import { downloadFile } from '@umkm-pos/ui/helpers/download';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { useDarkMode } from '@umkm-pos/ui/composables/useDarkMode';

Chart.register(...registerables);

type ViewMode = 'both' | 'revenue' | 'transactions';

interface Props {
  data: DailyReportItem[] | null;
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

const { isDark } = useDarkMode();

const viewModes: { label: string; value: ViewMode }[] = [
  { label: 'Keduanya', value: 'both' },
  { label: 'Pendapatan', value: 'revenue' },
  { label: 'Transaksi', value: 'transactions' },
];
const viewMode = ref<ViewMode>('both');

const chartCanvas = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;
const isExporting = ref(false);

const outlet = getOutlet();
const canExport = isHasPermission(EXPORT);

const sortedData = computed(() => {
  if (!props.data || props.data.length === 0) return [];
  return [...props.data].sort(
    (a, b) => new Date(a.report_date).getTime() - new Date(b.report_date).getTime(),
  );
});

const hasData = computed(() => sortedData.value.length > 0);

const insights = computed(() => {
  const rows = sortedData.value;
  if (rows.length === 0) {
    return {
      totalSales: 0,
      totalTransactions: 0,
      activeDays: 0,
      peak: null as DailyReportItem | null,
      lowest: null as DailyReportItem | null,
    };
  }

  let totalSales = 0;
  let totalTransactions = 0;
  let activeDays = 0;
  let peak = rows[0];
  let lowest = rows[0];

  for (const row of rows) {
    const sales = Number(row.total_sales || 0);
    const tx = Number(row.total_transactions || 0);
    totalSales += sales;
    totalTransactions += tx;
    if (sales > 0 || tx > 0) activeDays += 1;
    if (sales > Number(peak.total_sales || 0)) peak = row;
    if (sales < Number(lowest.total_sales || 0)) lowest = row;
  }

  return { totalSales, totalTransactions, activeDays, peak, lowest };
});

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatNumber = (value: number): string =>
  new Intl.NumberFormat('id-ID').format(Number(value || 0));

const formatShortDate = (raw: string): string => {
  const date = new Date(raw);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

const formatFullDate = (raw: string): string => {
  const date = new Date(raw);
  return date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(15, 118, 110, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const getPrimaryColor = (): string => {
  if (typeof window === 'undefined') return '#0F766E';
  const cssColor = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim();
  return cssColor || '#0F766E';
};

const handleExport = async () => {
  if (!hasData.value || isExporting.value) return;

  try {
    isExporting.value = true;
    const rows = sortedData.value;
    const dateFrom = props.dateFrom || new Date(rows[0].report_date).toISOString().split('T')[0];
    const dateTo = props.dateTo || new Date(rows[rows.length - 1].report_date).toISOString().split('T')[0];

    const blob = await exportDailyReports({
      date_from: dateFrom,
      date_to: dateTo,
      outlet_id: outlet?.id,
    });
    downloadFile(blob, `Tren_Penjualan_${dateFrom}_${dateTo}.xlsx`);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal ekspor',
      message: error instanceof Error ? error.message : 'Tidak dapat mengunduh laporan harian.',
    });
  } finally {
    isExporting.value = false;
  }
};

const destroyChart = () => {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
};

const initializeChart = () => {
  if (!chartCanvas.value || !hasData.value) return;
  destroyChart();

  const ctx = chartCanvas.value.getContext('2d');
  if (!ctx) return;

  const rows = sortedData.value;
  const dark = isDark.value;
  const isMobile = window.innerWidth < 768;
  const primaryColor = getPrimaryColor();
  const txColor = '#10B981';

  const tickColor = dark ? '#9CA3AF' : '#6B7280';
  const gridColor = dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)';
  const tooltipBg = dark ? 'rgba(24, 24, 27, 0.96)' : 'rgba(15, 23, 42, 0.92)';
  const tooltipBorder = dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.1)';

  const labels = rows.map((item) => formatShortDate(item.report_date));
  const fullDates = rows.map((item) => formatFullDate(item.report_date));
  const revenueData = rows.map((item) => Number(item.total_sales || 0));
  const transactionsData = rows.map((item) => Number(item.total_transactions || 0));

  const areaGradient = ctx.createLinearGradient(0, 0, 0, 280);
  areaGradient.addColorStop(0, hexToRgba(primaryColor, dark ? 0.32 : 0.2));
  areaGradient.addColorStop(1, hexToRgba(primaryColor, 0.0));

  const txGradient = ctx.createLinearGradient(0, 0, 0, 280);
  txGradient.addColorStop(0, dark ? 'rgba(16, 185, 129, 0.24)' : 'rgba(16, 185, 129, 0.16)');
  txGradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

  const showRevenue = viewMode.value === 'both' || viewMode.value === 'revenue';
  const showTransactions = viewMode.value === 'both' || viewMode.value === 'transactions';

  const datasets: any[] = [];

  if (showRevenue) {
    datasets.push({
      label: 'Pendapatan',
      data: revenueData,
      borderColor: primaryColor,
      backgroundColor: areaGradient,
      borderWidth: 2.5,
      tension: 0.35,
      fill: true,
      pointRadius: rows.length > 20 ? (isMobile ? 0 : 2) : 3.5,
      pointHoverRadius: 6,
      pointBackgroundColor: primaryColor,
      pointBorderColor: dark ? '#18181b' : '#ffffff',
      pointBorderWidth: 2,
      yAxisID: 'y',
    });
  }

  if (showTransactions) {
    datasets.push({
      label: 'Transaksi',
      data: transactionsData,
      borderColor: txColor,
      backgroundColor: viewMode.value === 'transactions' ? txGradient : 'transparent',
      borderWidth: 2,
      borderDash: viewMode.value === 'both' ? [5, 4] : [],
      tension: 0.35,
      fill: viewMode.value === 'transactions',
      pointRadius: rows.length > 20 ? (isMobile ? 0 : 2) : 3,
      pointHoverRadius: 5,
      pointBackgroundColor: txColor,
      pointBorderColor: dark ? '#18181b' : '#ffffff',
      pointBorderWidth: 2,
      yAxisID: viewMode.value === 'both' ? 'y1' : 'y',
    });
  }

  const scales: Record<string, any> = {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: tickColor,
        font: { size: isMobile ? 10 : 11 },
        maxTicksLimit: isMobile ? 6 : 10,
        maxRotation: 0,
      },
    },
    y: {
      type: 'linear',
      display: true,
      position: 'left',
      beginAtZero: true,
      border: { display: false, dash: [4, 4] },
      grid: {
        color: gridColor,
      },
      ticks: {
        color: tickColor,
        font: { size: isMobile ? 10 : 11 },
        maxTicksLimit: 6,
        callback: (value: number | string) => {
          const num = Number(value);
          if (viewMode.value === 'transactions') {
            return formatNumber(num);
          }
          return new Intl.NumberFormat('id-ID', {
            notation: 'compact',
            compactDisplay: 'short',
          }).format(num);
        },
      },
    },
  };

  if (viewMode.value === 'both') {
    scales.y1 = {
      type: 'linear',
      display: true,
      position: 'right',
      beginAtZero: true,
      border: { display: false },
      grid: { drawOnChartArea: false },
      ticks: {
        color: tickColor,
        font: { size: isMobile ? 10 : 11 },
        maxTicksLimit: 6,
        precision: 0,
        callback: (value: number | string) => formatNumber(Number(value)),
      },
    };
  }

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: true,
          mode: 'index',
          intersect: false,
          backgroundColor: tooltipBg,
          titleColor: '#F9FAFB',
          bodyColor: '#E5E7EB',
          borderColor: tooltipBorder,
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          displayColors: true,
          boxPadding: 5,
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              return fullDates[idx] || '';
            },
            label: (context) => {
              const val = Number(context.parsed.y ?? 0);
              if (context.dataset.label === 'Pendapatan') {
                return ` Pendapatan: ${formatCurrency(val)}`;
              }
              return ` Transaksi: ${formatNumber(val)}`;
            },
          },
        },
      },
      scales,
      animation: {
        duration: 500,
        easing: 'easeOutQuart',
      },
    },
  });
};

watch(
  () => [props.data, props.loading, viewMode.value, isDark.value],
  async () => {
    if (hasData.value && !props.loading) {
      await nextTick();
      initializeChart();
    } else {
      destroyChart();
    }
  },
  { deep: true },
);

onMounted(() => {
  if (hasData.value && !props.loading) {
    initializeChart();
  }
});

onBeforeUnmount(() => {
  destroyChart();
});
</script>
