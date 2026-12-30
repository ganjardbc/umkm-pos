<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Perbandingan Outlet
      </h1>

      <DatePicker
        v-model="dateRange"
        selection-mode="range"
        :max-date="new Date()"
        date-format="yy-mm-dd"
        show-button-bar
        :manual-input="false"
        placeholder="Pilih rentang tanggal"
        show-icon
        class="w-full sm:w-72 shrink-0"
      />
    </div>

    <Message v-if="dateRangeError" severity="error" size="small" variant="simple">
      {{ dateRangeError }}
    </Message>

    <UiLoading v-if="loading" message="Memuat laporan..." />

    <template v-else>
      <ReportTotals v-if="rows.length" :items="totals" />

      <UiEmptyState
        v-if="rows.length === 0"
        icon="pi pi-building"
        title="Belum ada transaksi pada rentang ini"
        description="Pilih rentang tanggal lain untuk membandingkan performa outlet."
      />

      <div v-else class="grid gap-3 md:grid-cols-2">
        <UiCard
          v-for="row in rows"
          :key="row.outlet_id || row.outlet_name"
        >
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 shrink-0 rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
                  <i class="pi pi-building text-base!" />
                </div>
                <div class="min-w-0">
                  <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ row.outlet_name }}
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400">
                    {{ row.total_transactions }} transaksi
                  </div>
                </div>
              </div>

              <div class="text-right shrink-0">
                <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50">
                  {{ formatPrice(row.total_revenue) }}
                </div>
                <div class="text-[11px] font-semibold text-primary dark:text-primary-400">
                  {{ revenueShare(row.total_revenue) }}% kontribusi
                </div>
              </div>
            </div>

            <div class="h-2 w-full rounded-full bg-gray-100 dark:bg-dark overflow-hidden">
              <div
                class="h-full rounded-full bg-primary transition-all"
                :style="{ width: `${revenueShare(row.total_revenue)}%` }"
              />
            </div>
          </div>
        </UiCard>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useDateRange } from '@/modules/reports/composables/useDateRange.ts';
import { getOutletComparison } from '@/modules/reports/services/api.ts';
import ReportTotals from '@/modules/reports/components/ReportTotals.vue';
import { formatPrice, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const { dateRange, dateRangeError, params } = useDateRange();
const loading = ref(false);
const rows = ref<any[]>([]);

const totalRevenue = computed(() =>
  rows.value.reduce((sum, r) => sum + Number(r.total_revenue ?? 0), 0),
);
const totalTransactions = computed(() =>
  rows.value.reduce((sum, r) => sum + Number(r.total_transactions ?? 0), 0),
);

const revenueShare = (value: number) => {
  if (!totalRevenue.value) return 0;
  return Math.round((Number(value ?? 0) / totalRevenue.value) * 100);
};

const avgRevenuePerOutlet = computed(() =>
  rows.value.length ? Math.round(totalRevenue.value / rows.value.length) : 0,
);

const totals = computed(() => [
  {
    label: 'Total Pendapatan',
    value: formatPrice(totalRevenue.value),
    icon: 'pi-wallet',
    badgeClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
  },
  {
    label: 'Total Transaksi',
    value: String(totalTransactions.value),
    icon: 'pi-shopping-cart',
    badgeClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
  },
  {
    label: 'Jumlah Outlet',
    value: String(rows.value.length),
    icon: 'pi-building',
    badgeClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400',
  },
  {
    label: 'Rata-rata / Outlet',
    value: formatPrice(avgRevenuePerOutlet.value),
    icon: 'pi-chart-line',
    badgeClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
  },
]);

watch(params, async (p) => {
  if (!p || dateRangeError.value) return;
  try {
    loading.value = true;
    rows.value = await getOutletComparison(p);
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat laporan.' });
  } finally {
    loading.value = false;
  }
});
</script>
