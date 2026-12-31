<template>
  <UiCard>
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Metrik Performa
        </h2>
        <span
          v-if="!loading && metrics.length > 0"
          class="rounded-full bg-gray-100 dark:bg-dark px-2.5 py-0.5 text-[11px] font-bold text-gray-600 dark:text-gray-300"
        >
          {{ metrics.length }} kasir
        </span>
      </div>

      <UiLoading v-if="loading" message="Memuat metrik performa..." />

      <UiEmptyState
        v-else-if="metrics.length === 0"
        class="py-8!"
        icon="pi pi-chart-bar"
        title="Belum ada data metrik"
        description="Performa setiap kasir akan muncul setelah ada transaksi."
      />

      <div v-else class="space-y-6">
        <!-- Summary Chart -->
        <div class="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/40 dark:bg-dark p-4 space-y-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Transaksi &amp; Pendapatan per Kasir
          </h3>
          <div class="relative w-full h-[280px]">
            <canvas ref="summaryChartCanvas" />
          </div>
        </div>

        <!-- Detail Kasir Cards -->
        <div class="space-y-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Detail Kasir
          </h3>

          <div class="space-y-3">
            <div
              v-for="(metric, index) in sortedMetrics"
              :key="metric.user_id"
              class="rounded-xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-dark-secondary p-4 space-y-3.5"
            >
              <!-- Cashier Identity + Revenue -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-sm"
                    :class="
                      index === 0 && sortedMetrics.length > 1
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
                    "
                  >
                    {{ getInitial(metric.user_name) }}
                  </div>

                  <div class="min-w-0 flex-1 space-y-0.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        v-if="sortedMetrics.length > 1"
                        class="text-xs font-extrabold text-gray-400 dark:text-gray-500"
                      >
                        #{{ index + 1 }}
                      </span>
                      <span class="truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                        {{ metric.user_name }}
                      </span>
                      <Tag
                        v-if="showOwnerStatus && metric.is_owner"
                        value="Penanggung Jawab"
                        severity="info"
                        class="text-[10px]!"
                      />
                      <Tag
                        v-if="showRemovedStatus && metric.participant_removed_at"
                        value="Dihapus"
                        severity="warn"
                        class="text-[10px]!"
                      />
                    </div>
                    <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                      Ditambahkan {{ formatDateTime(metric.participant_added_at) }}
                    </div>
                  </div>
                </div>

                <div class="sm:text-right shrink-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Total Pendapatan</div>
                  <div class="text-base font-extrabold text-primary dark:text-primary-400 tabular-nums">
                    {{ getCurrency(metric.total_amount) }}
                  </div>
                </div>
              </div>

              <!-- Revenue share bar (only when multiple cashiers have revenue) -->
              <div
                v-if="sortedMetrics.length > 1 && totalRevenue > 0"
                class="space-y-1"
              >
                <div class="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                  <span>Kontribusi shift</span>
                  <span class="font-semibold tabular-nums">{{ getSharePercent(metric.total_amount) }}%</span>
                </div>
                <div class="h-1.5 w-full rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-primary transition-all duration-300"
                    :style="{ width: `${getSharePercent(metric.total_amount)}%` }"
                  />
                </div>
              </div>

              <!-- 3-Column KPI Strip -->
              <div class="grid grid-cols-3 gap-2 rounded-xl bg-gray-50 dark:bg-dark p-3">
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Transaksi</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums">
                    {{ metric.transaction_count }}x
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Rata-rata</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums truncate">
                    {{ getCurrency(metric.average_transaction_amount) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Durasi</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ formatDuration(metric.participation_duration_minutes) }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, onBeforeUnmount, nextTick } from 'vue';
import { Chart, registerables } from 'chart.js';
import { getParticipantMetrics } from '@/modules/cash-session/services/api';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getCurrency, getErrorMessage, formatDateTime, formatDuration } from '@umkm-pos/ui/helpers/utils';
import { useDarkMode } from '@umkm-pos/ui/composables/useDarkMode';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

Chart.register(...registerables);

interface Metric {
  user_id: string;
  user_name: string;
  transaction_count: number;
  total_amount: number;
  average_transaction_amount: number;
  participation_duration_minutes: number;
  participant_added_at: string;
  participant_removed_at?: string;
  is_owner?: boolean;
}

interface Participant {
  user_id: string;
  user_name: string;
  is_owner: boolean;
  participant_added_at: string;
  participant_removed_at?: string;
  transaction_count: number;
}

const props = defineProps({
  shiftId: {
    type: String,
    required: true,
  },
  participants: {
    type: Array as () => Array<Participant>,
    required: true,
  },
  showOwnerStatus: {
    type: Boolean,
    default: true,
  },
  showRemovedStatus: {
    type: Boolean,
    default: true,
  },
});

const { isDark } = useDarkMode();

const metrics = ref<Metric[]>([]);
const loading = ref(false);
const summaryChartCanvas = ref<HTMLCanvasElement | null>(null);
let summaryChartInstance: Chart | null = null;

const sortedMetrics = computed(() =>
  [...metrics.value].sort((a, b) => Number(b.total_amount || 0) - Number(a.total_amount || 0)),
);

const totalRevenue = computed(() =>
  sortedMetrics.value.reduce((sum, m) => sum + Number(m.total_amount || 0), 0),
);

const getSharePercent = (amount: number) => {
  if (totalRevenue.value <= 0) return 0;
  return Math.round((Number(amount || 0) / totalRevenue.value) * 100);
};

const getInitial = (name?: string) => (name?.trim().charAt(0).toUpperCase() || '?');

const initializeSummaryChart = () => {
  if (!summaryChartCanvas.value || sortedMetrics.value.length === 0) return;

  if (summaryChartInstance) {
    summaryChartInstance.destroy();
    summaryChartInstance = null;
  }

  const textColor = isDark.value ? '#a1a1aa' : '#64748b';
  const gridColor = isDark.value ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  const isMobile = window.innerWidth < 768;

  try {
    summaryChartInstance = new Chart(summaryChartCanvas.value, {
      type: 'bar',
      data: {
        labels: sortedMetrics.value.map((m) => m.user_name),
        datasets: [
          {
            label: 'Transaksi',
            data: sortedMetrics.value.map((m) => m.transaction_count),
            backgroundColor: isDark.value ? 'rgba(96, 165, 250, 0.8)' : 'rgba(59, 130, 246, 0.85)',
            borderRadius: 6,
            maxBarThickness: 40,
            yAxisID: 'y',
          },
          {
            label: 'Pendapatan (Rp)',
            data: sortedMetrics.value.map((m) => m.total_amount),
            backgroundColor: isDark.value ? 'rgba(52, 211, 153, 0.8)' : 'rgba(16, 185, 129, 0.85)',
            borderRadius: 6,
            maxBarThickness: 40,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              color: textColor,
              usePointStyle: true,
              boxWidth: 8,
              padding: isMobile ? 10 : 14,
              font: { size: isMobile ? 11 : 12 },
            },
          },
          tooltip: {
            enabled: true,
            mode: 'index',
            intersect: false,
            callbacks: {
              label(context) {
                const label = context.dataset.label ? `${context.dataset.label}: ` : '';
                if (context.parsed.y === null) return label;
                if (context.datasetIndex === 1) {
                  return label + getCurrency(context.parsed.y);
                }
                return `${label}${new Intl.NumberFormat('id-ID').format(context.parsed.y)}x`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: textColor,
              font: { size: isMobile ? 10 : 11 },
            },
          },
          y: {
            type: 'linear',
            position: 'left',
            border: { display: false, dash: [4, 4] },
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              precision: 0,
              font: { size: isMobile ? 10 : 11 },
            },
          },
          y1: {
            type: 'linear',
            position: 'right',
            border: { display: false },
            grid: { drawOnChartArea: false },
            ticks: {
              color: textColor,
              font: { size: isMobile ? 10 : 11 },
              callback(value) {
                return new Intl.NumberFormat('id-ID', {
                  notation: 'compact',
                  compactDisplay: 'short',
                }).format(value as number);
              },
            },
          },
        },
      },
    });
  } catch (err) {
    console.error('Chart rendering error:', err);
  }
};

const loadMetrics = async () => {
  loading.value = true;
  try {
    const metricsData: Metric[] = [];
    for (const participant of props.participants as Participant[]) {
      try {
        const response = await getParticipantMetrics(props.shiftId, participant.user_id);
        const { data, success } = response?.data || {};
        if (success) {
          metricsData.push({
            ...data,
            is_owner: Boolean(participant.is_owner),
          });
        }
      } catch (error) {
        console.error(`Failed to load metrics for ${participant.user_name}:`, error);
      }
    }
    metrics.value = metricsData;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Gagal memuat data metrik',
    });
  } finally {
    loading.value = false;
  }

  await nextTick();
  initializeSummaryChart();
};

watch(() => props.participants, loadMetrics, { deep: true });
watch(isDark, () => {
  if (sortedMetrics.value.length > 0) initializeSummaryChart();
});

onMounted(() => {
  loadMetrics();
});

onBeforeUnmount(() => {
  if (summaryChartInstance) {
    summaryChartInstance.destroy();
    summaryChartInstance = null;
  }
});
</script>
