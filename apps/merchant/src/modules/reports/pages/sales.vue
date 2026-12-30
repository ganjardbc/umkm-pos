<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Laporan Penjualan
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

    <template v-else-if="summary">
      <ReportTotals :items="totals" />

      <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <UiCard>
          <div class="space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Penjualan Harian
            </h2>

            <div
              v-if="daily.length === 0"
              class="py-8 text-center text-sm text-gray-400"
            >
              Belum ada transaksi pada rentang ini.
            </div>

            <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
              <div
                v-for="row in daily"
                :key="row.report_date"
                class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-9 h-9 shrink-0 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
                    <i class="pi pi-calendar text-sm!" />
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                      {{ formatDate(row.report_date) }}
                    </div>
                    <div class="text-xs text-gray-500 dark:text-gray-400">
                      {{ row.total_transactions }} transaksi
                    </div>
                  </div>
                </div>

                <div class="text-sm font-bold text-gray-900 dark:text-gray-50 shrink-0">
                  {{ formatPrice(row.total_sales) }}
                </div>
              </div>
            </div>
          </div>
        </UiCard>

        <UiCard>
          <div class="space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Produk Terlaris
            </h2>

            <div
              v-if="products.length === 0"
              class="py-8 text-center text-sm text-gray-400"
            >
              Belum ada penjualan produk pada rentang ini.
            </div>

            <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
              <div
                v-for="(item, index) in products"
                :key="item.product_id || item.product_name || index"
                class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <span
                    class="inline-flex w-8 h-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold"
                    :class="
                      index < 3
                        ? 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
                        : 'bg-gray-100 text-gray-500 dark:bg-dark dark:text-gray-400'
                    "
                  >
                    #{{ index + 1 }}
                  </span>
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                      {{ item.product_name }}
                    </div>
                    <div class="text-xs text-gray-500 dark:text-gray-400">
                      {{ item.total_qty }} terjual
                    </div>
                  </div>
                </div>

                <div class="text-sm font-bold text-gray-900 dark:text-gray-50 shrink-0">
                  {{ formatPrice(item.total_revenue) }}
                </div>
              </div>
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
import { getSummary, getDailySales, getTopProducts } from '@/modules/reports/services/api.ts';
import ReportTotals from '@/modules/reports/components/ReportTotals.vue';
import { formatDate, formatPrice, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const { dateRange, dateRangeError, params } = useDateRange();
const loading = ref(false);
const summary = ref<any>(null);
const daily = ref<any[]>([]);
const products = ref<any[]>([]);

const totals = computed(() => [
  {
    label: 'Total Penjualan',
    value: formatPrice(summary.value.total_sales),
    icon: 'pi-wallet',
    badgeClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
  },
  {
    label: 'Total Transaksi',
    value: String(summary.value.total_transactions),
    icon: 'pi-shopping-cart',
    badgeClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
  },
  {
    label: 'Rata-rata / Hari',
    value: formatPrice(summary.value.avg_daily_sales),
    icon: 'pi-chart-line',
    badgeClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400',
  },
  {
    label: 'Transaksi / Hari',
    value: summary.value.avg_daily_transactions.toFixed(1),
    icon: 'pi-receipt',
    badgeClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
  },
]);

// Re-runs whenever a complete, valid range is picked (params is null while only the start date is set).
watch(params, async (p) => {
  if (!p || dateRangeError.value) return;
  try {
    loading.value = true;
    [summary.value, daily.value, products.value] = await Promise.all([
      getSummary(p),
      getDailySales(p),
      getTopProducts({ ...p, limit: 10 }),
    ]);
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat laporan.' });
  } finally {
    loading.value = false;
  }
});
</script>
