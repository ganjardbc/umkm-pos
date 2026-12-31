<template>
  <div class="w-full space-y-4">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">Arus Kas</h1>
      <Button
        v-if="canExport"
        label="Unduh Excel"
        icon="pi pi-download"
        severity="secondary"
        variant="outlined"
        size="small"
        :loading="exporting"
        :disabled="!report?.wallets.length"
        @click="download"
      />
    </div>

    <div class="grid gap-3 sm:flex">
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
      <Select
        v-model="walletId"
        :options="walletOptions"
        option-label="name"
        option-value="id"
        class="w-full sm:w-64"
        aria-label="Wallet"
        @change="load"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat arus kas..." />

    <UiEmptyState
      v-else-if="!report?.wallets.length"
      icon="pi pi-chart-line"
      title="Belum ada data"
      description="Tidak ada wallet yang bisa ditampilkan untuk pilihan ini."
    />

    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <UiCard v-for="item in summary" :key="item.label">
          <div class="text-xs text-gray-500 dark:text-gray-400">{{ item.label }}</div>
          <div class="text-lg font-extrabold tabular-nums break-words" :class="item.class">{{ formatCash(item.value) }}</div>
        </UiCard>
      </div>

      <p v-if="report.totals.transfer_net" class="text-xs text-gray-500 dark:text-gray-400">
        Termasuk pindah dana dengan wallet di luar pilihan ini: {{ formatCash(report.totals.transfer_net) }}.
      </p>

      <div class="grid gap-4 md:grid-cols-2">
        <UiCard v-for="side in sides" :key="side.title">
          <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">{{ side.title }}</h2>
          <p v-if="!side.rows.length" class="text-sm text-gray-500 dark:text-gray-400">Tidak ada.</p>
          <ul v-else class="divide-y divide-gray-100 dark:divide-gray-700">
            <li v-for="row in side.rows" :key="`${row.category}-${row.category_id}`" class="flex justify-between gap-3 py-2 text-sm">
              <span class="min-w-0 truncate text-gray-700 dark:text-gray-300">{{ row.category_name || categoryLabel(row.category) }}</span>
              <span class="shrink-0 font-semibold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(row.amount) }}</span>
            </li>
          </ul>
        </UiCard>
      </div>

      <UiCard v-if="report.wallets.length > 1">
        <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Per wallet</h2>
        <ul class="divide-y divide-gray-100 dark:divide-gray-700">
          <li v-for="wallet in report.wallets" :key="wallet.id" class="py-2.5 first:pt-0 last:pb-0">
            <div class="flex justify-between gap-3 text-sm font-semibold text-gray-900 dark:text-gray-50">
              <span class="min-w-0 truncate">{{ wallet.name }}</span>
              <span class="shrink-0 tabular-nums">{{ formatCash(wallet.closing_balance) }}</span>
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              Awal {{ formatCash(wallet.opening_balance) }} · Masuk {{ formatCash(wallet.total_in) }} · Keluar
              {{ formatCash(wallet.total_out) }}
            </div>
          </li>
        </ul>
      </UiCard>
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
import {
  exportCashFlow,
  getCashFlow,
  getWalletBalances,
  type CashFlowReport,
} from '@/modules/wallet/services/api.ts';
import { categoryLabel } from '@/modules/wallet/services/categories.ts';

const outlet = getOutlet();
const canExport = isHasPermission('report.export');

const thisMonth = () => [dayjs().startOf('month').toDate(), new Date()];
const dateRange = ref<(Date | null)[]>(thisMonth());
// Not '': the select would show that as nothing chosen.
const ALL = 'all';
const walletId = ref(ALL);
const walletOptions = ref<{ id: string; name: string }[]>([{ id: ALL, name: 'Semua wallet' }]);
const report = ref<CashFlowReport | null>(null);
const loading = ref(true);
const exporting = ref(false);

const query = () => {
  const [from, to] = dateRange.value;
  const day = (value: Date) => dayjs(value).format('YYYY-MM-DD');
  return {
    date_from: day(from!),
    date_to: day(to ?? from!),
    outlet_id: outlet.id,
    wallet_id: walletId.value === ALL ? undefined : walletId.value,
  };
};

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

// A slow earlier answer must not replace a newer choice.
let latest = 0;
const load = async () => {
  const request = ++latest;
  loading.value = true;
  try {
    const data = await getCashFlow(query());
    if (request === latest) report.value = data;
  } catch (error) {
    if (request === latest) {
      report.value = null;
      fail(error, 'Arus kas gagal dimuat');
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
    downloadFile(await exportCashFlow(params), `Arus_Kas_${params.date_from}_${params.date_to}.xlsx`);
  } catch (error) {
    fail(error, 'Unduhan gagal');
  } finally {
    exporting.value = false;
  }
};

const summary = computed(() => {
  const totals = report.value!.totals;
  const neutral = 'text-gray-900 dark:text-gray-50';
  return [
    { label: 'Saldo awal periode', value: totals.opening_balance, class: neutral },
    { label: 'Uang masuk', value: totals.total_in, class: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Uang keluar', value: totals.total_out, class: 'text-red-600 dark:text-red-400' },
    { label: 'Saldo akhir periode', value: totals.closing_balance, class: neutral },
  ];
});
const sides = computed(() => [
  { title: 'Masuk per kategori', rows: report.value!.totals.in },
  { title: 'Keluar per kategori', rows: report.value!.totals.out },
]);

onMounted(async () => {
  load();
  try {
    const wallets = await getWalletBalances(outlet.id, true);
    walletOptions.value = [walletOptions.value[0]!, ...wallets];
  } catch (error) {
    fail(error, 'Daftar wallet gagal dimuat');
  }
});
</script>
