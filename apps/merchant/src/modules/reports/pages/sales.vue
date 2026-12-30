<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center gap-3">
      <DatePicker
        v-model="dateRange"
        selection-mode="range"
        :max-date="new Date()"
        date-format="yy-mm-dd"
        show-button-bar
        :manual-input="false"
        placeholder="Pilih rentang tanggal"
        show-icon
        class="w-full sm:w-72"
      />
      <Message v-if="dateRangeError" severity="error" size="small" variant="simple">
        {{ dateRangeError }}
      </Message>
    </div>

    <UiLoading v-if="loading" message="Memuat laporan..." />

    <template v-else-if="summary">
      <ReportTotals :items="totals" />

      <div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <UiCard>
          <div class="space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Penjualan Harian
            </h2>
            <DataTable :value="daily" size="small" scrollable>
              <template #empty>
                <div class="py-6 text-center text-sm text-gray-400">
                  Belum ada transaksi pada rentang ini.
                </div>
              </template>
              <Column header="Tanggal">
                <template #body="{ data }">
                  <span class="font-medium">{{ formatDate(data.report_date) }}</span>
                </template>
              </Column>
              <Column header="Transaksi" field="total_transactions" />
              <Column header="Penjualan">
                <template #body="{ data }">
                  <span class="font-semibold text-gray-900 dark:text-gray-50">
                    {{ formatPrice(data.total_sales) }}
                  </span>
                </template>
              </Column>
            </DataTable>
          </div>
        </UiCard>

        <UiCard>
          <div class="space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Produk Terlaris
            </h2>
            <DataTable :value="products" size="small" scrollable>
              <template #empty>
                <div class="py-6 text-center text-sm text-gray-400">
                  Belum ada penjualan produk pada rentang ini.
                </div>
              </template>
              <Column header="#" class="w-12">
                <template #body="{ index }">
                  <span
                    class="inline-flex w-6 h-6 items-center justify-center rounded-full text-xs font-bold"
                    :class="
                      index < 3
                        ? 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
                        : 'text-gray-400'
                    "
                  >
                    {{ index + 1 }}
                  </span>
                </template>
              </Column>
              <Column header="Produk" field="product_name" />
              <Column header="Terjual" field="total_qty" />
              <Column header="Pendapatan">
                <template #body="{ data }">
                  <span class="font-semibold text-gray-900 dark:text-gray-50">
                    {{ formatPrice(data.total_revenue) }}
                  </span>
                </template>
              </Column>
            </DataTable>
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
