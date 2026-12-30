<template>
  <div class="w-full space-y-6">
    <!-- Top Overview: Greeting, Today Sales, Kas Laci, Quick Actions, Onboarding -->
    <DashboardHomeSection />

    <!-- Analytics & Reports Section -->
    <div class="space-y-4 pt-2 border-t border-gray-200 dark:border-gray-800">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-3">
            <h2 class="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
              Laporan &amp; Analitik
            </h2>
            <router-link
              v-if="canReadReports"
              :to="PATH_SALES"
              class="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-primary-400 hover:opacity-80 whitespace-nowrap"
            >
              <span>Selengkapnya</span>
              <i class="pi pi-chevron-right text-[10px]!" />
            </router-link>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Ringkasan penjualan berdasarkan rentang tanggal terpilih.
          </p>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <!-- Quick Preset Filter -->
          <SelectButton
            v-model="activePreset"
            :options="datePresets"
            option-label="label"
            option-value="key"
            :allow-empty="false"
            aria-label="Rentang tanggal cepat"
            class="w-full sm:w-auto"
            :pt="{ pcToggleButton: { root: { class: 'flex-1 sm:flex-initial' } } }"
            @update:model-value="onPresetChange"
          />

          <DatePicker
            v-model="dateRange"
            selection-mode="range"
            :max-date="new Date()"
            date-format="yy-mm-dd"
            show-button-bar
            :manual-input="false"
            placeholder="Pilih rentang tanggal"
            show-icon
            class="w-full sm:w-64"
            @update:model-value="onManualDateChange"
          />
        </div>
      </div>

      <!-- Validation Error Message -->
      <Message
        v-if="dateRangeError"
        severity="error"
        size="small"
        variant="simple"
      >
        {{ dateRangeError }}
      </Message>

      <!-- Sales Summary KPIs -->
      <SalesSummaryChart
        :data="salesSummaryData"
        :loading="salesSummaryLoading"
        :error="salesSummaryError"
        :date-from="formattedDateRange?.date_from"
        :date-to="formattedDateRange?.date_to"
        title="Ringkasan Penjualan"
        @retry="retrySalesSummary"
      />

      <!-- Daily Reports Chart - Full Width -->
      <DailyReportsChart
        :data="dailyReportsData"
        :loading="dailyReportsLoading"
        :error="dailyReportsError"
        :date-from="formattedDateRange?.date_from"
        :date-to="formattedDateRange?.date_to"
        title="Tren Penjualan Harian"
        @retry="retryDailyReports"
      />

      <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        <!-- Top Products Leaderboard -->
        <TopProductsChart
          :data="topProductsData"
          :loading="topProductsLoading"
          :error="topProductsError"
          :date-from="formattedDateRange?.date_from"
          :date-to="formattedDateRange?.date_to"
          title="Produk Terlaris"
          @retry="retryTopProducts"
        />

        <!-- Outlet Comparison Cards -->
        <OutletComparisonChart
          :data="outletComparisonData"
          :loading="outletComparisonLoading"
          :error="outletComparisonError"
          :date-from="formattedDateRange?.date_from"
          :date-to="formattedDateRange?.date_to"
          title="Perbandingan Outlet"
          @retry="retryOutletComparison"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type {
  SalesSummaryResponse,
  DailyReportsResponse,
  TopProductsResponse,
  OutletComparisonResponse,
} from '@/modules/dashboard/types/reports.ts';
import { ref, computed, onMounted, watch } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { PATH_SALES } from '@/modules/reports/services/constants.ts';
import { READ as REPORT_READ } from '@/modules/reports/services/rbac.ts';
import {
  getSalesSummary,
  getDailyReports,
  getTopProducts,
  getOutletComparison,
} from '@/modules/dashboard/services/api.ts';
import SalesSummaryChart from '@/modules/dashboard/components/SalesSummaryChart.vue';
import DailyReportsChart from '@/modules/dashboard/components/DailyReportsChart.vue';
import TopProductsChart from '@/modules/dashboard/components/TopProductsChart.vue';
import OutletComparisonChart from '@/modules/dashboard/components/OutletComparisonChart.vue';
import DashboardHomeSection from '@/modules/dashboard/components/DashboardHomeSection.vue';

// Date range state
const dateRange = ref<Date[] | null>(null);
const dateRangeError = ref<string | null>(null);

// Chart data states
const salesSummaryData = ref<SalesSummaryResponse['data'] | null>(null);
const dailyReportsData = ref<DailyReportsResponse['data'] | null>(null);
const topProductsData = ref<TopProductsResponse['data'] | null>(null);
const outletComparisonData = ref<OutletComparisonResponse['data'] | null>(null);

// Loading states
const salesSummaryLoading = ref<boolean>(false);
const dailyReportsLoading = ref<boolean>(false);
const topProductsLoading = ref<boolean>(false);
const outletComparisonLoading = ref<boolean>(false);

// Error states
const salesSummaryError = ref<string | null>(null);
const dailyReportsError = ref<string | null>(null);
const topProductsError = ref<string | null>(null);
const outletComparisonError = ref<string | null>(null);

const outlet = getOutlet();
const canReadReports = computed(() => isHasPermission(REPORT_READ));

type PresetKey = '7d' | '14d' | '30d' | '90d' | 'custom';

const datePresets: { key: Exclude<PresetKey, 'custom'>; label: string }[] = [
  { key: '7d', label: '7H' },
  { key: '14d', label: '14H' },
  { key: '30d', label: '30H' },
  { key: '90d', label: '90H' },
];

const activePreset = ref<PresetKey>('30d');

const getPresetRange = (key: Exclude<PresetKey, 'custom'>): [Date, Date] => {
  const end = new Date();
  const start = new Date();
  if (key === '7d') {
    start.setDate(start.getDate() - 6);
  } else if (key === '14d') {
    start.setDate(start.getDate() - 13);
  } else if (key === '30d') {
    start.setDate(start.getDate() - 29);
  } else {
    start.setDate(start.getDate() - 89);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return [start, end];
};

const applyPreset = (key: Exclude<PresetKey, 'custom'>) => {
  activePreset.value = key;
  dateRange.value = getPresetRange(key);
};

const onPresetChange = (key: PresetKey | null) => {
  if (!key || key === 'custom') return;
  applyPreset(key);
};

const onManualDateChange = () => {
  activePreset.value = 'custom';
};

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const initializeDateRange = () => {
  applyPreset('30d');
};

const validateDateRange = (): boolean => {
  dateRangeError.value = null;

  const [start, end] = dateRange.value ?? [];

  if (!start || !end) {
    dateRangeError.value = 'Silakan pilih tanggal mulai dan tanggal akhir';
    return false;
  }

  const startDay = new Date(start);
  const endDay = new Date(end);
  const today = new Date();
  startDay.setHours(0, 0, 0, 0);
  endDay.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  if (startDay > endDay) {
    dateRangeError.value = 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir';
    return false;
  }

  if (endDay > today) {
    dateRangeError.value = 'Tanggal akhir tidak boleh lebih dari hari ini';
    return false;
  }

  return true;
};

const formattedDateRange = computed(() => {
  if (!dateRange.value || dateRange.value.length !== 2) {
    return null;
  }

  const [start, end] = dateRange.value;

  if (!start || !end) {
    return null;
  }

  return {
    date_from: formatDate(start),
    date_to: formatDate(end),
  };
});

const params = computed(() => {
  if (!formattedDateRange.value) {
    return null;
  }

  return {
    ...formattedDateRange.value,
    outlet_id: outlet?.id,
  };
});

const fetchAllReports = async () => {
  if (!params.value) {
    return;
  }

  salesSummaryLoading.value = true;
  dailyReportsLoading.value = true;
  topProductsLoading.value = true;
  outletComparisonLoading.value = true;

  salesSummaryError.value = null;
  dailyReportsError.value = null;
  topProductsError.value = null;
  outletComparisonError.value = null;

  const results = await Promise.allSettled([
    getSalesSummary(params.value),
    getDailyReports(params.value),
    getTopProducts({ ...params.value, limit: 10 }),
    getOutletComparison(params.value),
  ]);

  if (results[0].status === 'fulfilled') {
    salesSummaryData.value = results[0].value;
  } else {
    salesSummaryError.value = results[0].reason instanceof Error
      ? results[0].reason.message
      : 'Gagal memuat ringkasan penjualan';
    salesSummaryData.value = null;
  }
  salesSummaryLoading.value = false;

  if (results[1].status === 'fulfilled') {
    dailyReportsData.value = results[1].value;
  } else {
    dailyReportsError.value = results[1].reason instanceof Error
      ? results[1].reason.message
      : 'Gagal memuat laporan harian';
    dailyReportsData.value = null;
  }
  dailyReportsLoading.value = false;

  if (results[2].status === 'fulfilled') {
    topProductsData.value = results[2].value;
  } else {
    topProductsError.value = results[2].reason instanceof Error
      ? results[2].reason.message
      : 'Gagal memuat produk terlaris';
    topProductsData.value = null;
  }
  topProductsLoading.value = false;

  if (results[3].status === 'fulfilled') {
    outletComparisonData.value = results[3].value;
  } else {
    outletComparisonError.value = results[3].reason instanceof Error
      ? results[3].reason.message
      : 'Gagal memuat perbandingan outlet';
    outletComparisonData.value = null;
  }
  outletComparisonLoading.value = false;
};

const retrySalesSummary = async () => {
  if (!params.value) return;

  salesSummaryLoading.value = true;
  salesSummaryError.value = null;

  try {
    salesSummaryData.value = await getSalesSummary(params.value);
  } catch (error) {
    salesSummaryError.value = error instanceof Error
      ? error.message
      : 'Gagal memuat ringkasan penjualan';
    salesSummaryData.value = null;
  } finally {
    salesSummaryLoading.value = false;
  }
};

const retryDailyReports = async () => {
  if (!params.value) return;

  dailyReportsLoading.value = true;
  dailyReportsError.value = null;

  try {
    dailyReportsData.value = await getDailyReports(params.value);
  } catch (error) {
    dailyReportsError.value = error instanceof Error
      ? error.message
      : 'Gagal memuat laporan harian';
    dailyReportsData.value = null;
  } finally {
    dailyReportsLoading.value = false;
  }
};

const retryTopProducts = async () => {
  if (!params.value) return;

  topProductsLoading.value = true;
  topProductsError.value = null;

  try {
    topProductsData.value = await getTopProducts({
      ...params.value,
      limit: 10,
    });
  } catch (error) {
    topProductsError.value = error instanceof Error
      ? error.message
      : 'Gagal memuat produk terlaris';
    topProductsData.value = null;
  } finally {
    topProductsLoading.value = false;
  }
};

const retryOutletComparison = async () => {
  if (!params.value) return;

  outletComparisonLoading.value = true;
  outletComparisonError.value = null;

  try {
    outletComparisonData.value = await getOutletComparison(params.value);
  } catch (error) {
    outletComparisonError.value = error instanceof Error
      ? error.message
      : 'Gagal memuat perbandingan outlet';
    outletComparisonData.value = null;
  } finally {
    outletComparisonLoading.value = false;
  }
};

watch(dateRange, () => {
  if (dateRange.value && dateRange.value.length === 2) {
    const isValid = validateDateRange();
    if (isValid) {
      fetchAllReports();
    }
  }
});

onMounted(() => {
  initializeDateRange();
});
</script>

<style scoped></style>
