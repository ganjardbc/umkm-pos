<template>
  <div class="w-full space-y-4">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 min-w-0">Laporan Pembelian</h1>
      <Button
        v-if="canExport"
        label="Unduh Excel"
        icon="pi pi-download"
        severity="secondary"
        variant="outlined"
        size="small"
        class="shrink-0"
        :loading="exporting"
        :disabled="!report?.totals.purchase_count"
        @click="download"
      />
    </div>

    <DatePicker
      v-model="dateRange"
      selection-mode="range"
      :max-date="new Date()"
      date-format="dd M yy"
      show-icon
      icon-display="input"
      :manual-input="false"
      class="w-full sm:w-72"
      aria-label="Periode"
      @update:model-value="onRange"
    />

    <UiLoading v-if="loading" message="Memuat laporan pembelian..." />

    <UiEmptyState
      v-else-if="!report?.totals.purchase_count"
      icon="pi pi-shopping-bag"
      title="Belum ada pembelian"
      description="Tidak ada pembelian di outlet ini pada periode yang dipilih."
    />

    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <UiCard v-for="item in summary" :key="item.label">
          <div class="text-xs text-gray-500 dark:text-gray-400">{{ item.label }}</div>
          <div class="text-lg font-extrabold tabular-nums break-words text-gray-900 dark:text-gray-50">
            {{ item.value }}
          </div>
        </UiCard>
      </div>
      <p class="text-xs text-gray-500 dark:text-gray-400">
        Sudah dibayar dan sisa utang dihitung sampai sekarang, untuk pembelian di periode ini. Pembelian yang dibatalkan
        tidak dihitung.
      </p>

      <div class="grid gap-4 md:grid-cols-2 items-start">
        <UiCard>
          <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Per supplier</h2>
          <ul class="divide-y divide-gray-100 dark:divide-gray-700">
            <li v-for="item in report.suppliers" :key="item.supplier_id ?? ''" class="flex justify-between gap-3 py-2.5 text-sm">
              <div class="min-w-0">
                <div class="truncate font-medium text-gray-900 dark:text-gray-50">{{ item.name || 'Tanpa supplier' }}</div>
                <div class="text-xs text-gray-500 dark:text-gray-400">
                  {{ item.purchase_count }} pembelian<template v-if="item.debt"> · utang {{ formatCash(item.debt) }}</template>
                </div>
              </div>
              <span class="shrink-0 font-semibold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(item.total) }}</span>
            </li>
          </ul>
        </UiCard>

        <UiCard>
          <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Per barang</h2>
          <ul class="divide-y divide-gray-100 dark:divide-gray-700">
            <li v-for="item in report.products" :key="item.product_id ?? item.name" class="flex justify-between gap-3 py-2.5 text-sm">
              <div class="min-w-0">
                <div class="truncate font-medium text-gray-900 dark:text-gray-50">{{ item.name }}</div>
                <div class="text-xs text-gray-500 dark:text-gray-400">
                  {{ item.qty }} buah · rata-rata {{ formatCash(item.total / item.qty) }}
                </div>
              </div>
              <span class="shrink-0 font-semibold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(item.total) }}</span>
            </li>
          </ul>
        </UiCard>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import dayjs from 'dayjs';
import { downloadFile } from '@umkm-pos/ui/helpers/download';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { exportPurchaseReport, getPurchaseReport, type PurchaseReport } from '@/modules/purchase/services/api.ts';

const outlet = getOutlet();
const canExport = isHasPermission('report.export');

const dateRange = ref<(Date | null)[]>([dayjs().startOf('month').toDate(), new Date()]);
const report = ref<PurchaseReport | null>(null);
const loading = ref(true);
const exporting = ref(false);

const query = () => {
  const [from, to] = dateRange.value;
  const day = (value: Date) => dayjs(value).format('YYYY-MM-DD');
  return { date_from: day(from!), date_to: day(to ?? from!), outlet_id: outlet.id };
};

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

// A slow earlier answer must not replace a newer choice.
let latest = 0;
const load = async () => {
  const request = ++latest;
  loading.value = true;
  try {
    const data = await getPurchaseReport(query());
    if (request === latest) report.value = data;
  } catch (error) {
    if (request === latest) {
      report.value = null;
      fail(error, 'Laporan pembelian gagal dimuat');
    }
  } finally {
    if (request === latest) loading.value = false;
  }
};

// The picker emits after the first of the two dates as well.
const onRange = () => {
  if (dateRange.value?.[0] && dateRange.value[1]) load();
};

const download = async () => {
  exporting.value = true;
  try {
    const params = query();
    downloadFile(await exportPurchaseReport(params), `Pembelian_${params.date_from}_${params.date_to}.xlsx`);
  } catch (error) {
    fail(error, 'Unduhan gagal');
  } finally {
    exporting.value = false;
  }
};

const summary = computed(() => {
  const totals = report.value!.totals;
  return [
    { label: 'Total pembelian', value: formatCash(totals.total) },
    { label: 'Sudah dibayar', value: formatCash(totals.paid) },
    { label: 'Sisa utang', value: formatCash(totals.debt) },
    { label: 'Jumlah pembelian', value: totals.purchase_count },
  ];
});

onMounted(load);
</script>
