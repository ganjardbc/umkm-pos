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

    <template v-else>
      <ReportTotals v-if="rows.length" :items="totals" />

      <UiCard>
        <div class="space-y-3">
          <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Perbandingan Outlet
          </h2>
          <DataTable :value="rows" size="small" scrollable>
            <template #empty>
              <div class="py-6 text-center text-sm text-gray-400">
                Belum ada transaksi pada rentang ini.
              </div>
            </template>
            <Column header="Outlet">
              <template #body="{ data }">
                <span class="font-semibold text-gray-900 dark:text-gray-50">
                  {{ data.outlet_name }}
                </span>
              </template>
            </Column>
            <Column header="Transaksi" field="total_transactions" />
            <Column header="Pendapatan">
              <template #body="{ data }">
                <span class="font-semibold text-gray-900 dark:text-gray-50">
                  {{ formatPrice(data.total_revenue) }}
                </span>
              </template>
            </Column>
            <Column header="Kontribusi" class="w-40">
              <template #body="{ data }">
                <div class="flex items-center gap-2">
                  <div class="h-2 flex-1 rounded-full bg-gray-100 dark:bg-dark overflow-hidden">
                    <div
                      class="h-full rounded-full bg-primary"
                      :style="{ width: `${revenueShare(data.total_revenue)}%` }"
                    />
                  </div>
                  <span class="text-xs text-gray-500 dark:text-gray-400 w-9 text-right">
                    {{ revenueShare(data.total_revenue) }}%
                  </span>
                </div>
              </template>
            </Column>
          </DataTable>
        </div>
      </UiCard>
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
