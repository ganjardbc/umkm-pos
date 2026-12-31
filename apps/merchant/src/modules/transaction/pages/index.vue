<template>
  <div class="w-full space-y-4">
    <!-- Tabs: Aktif & Dibatalkan -->
    <Tabs v-model:value="activeTab" @update:value="onTabChange">
      <TabList class="bg-transparent!">
        <Tab value="active">Aktif</Tab>
        <Tab value="cancelled">Dibatalkan</Tab>
      </TabList>
    </Tabs>

    <!-- Search + Filter button -->
    <div class="flex gap-2 items-center">
      <div class="flex-1 min-w-0">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari transaksi..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        icon="pi pi-sliders-h"
        label="Filter"
        :severity="activeFilterChips.length ? 'primary' : 'secondary'"
        :variant="activeFilterChips.length ? undefined : 'outlined'"
        :badge="activeFilterChips.length ? String(activeFilterChips.length) : undefined"
        @click="openFilterDialog"
      />
    </div>

    <!-- Order status chips (active tab only) -->
    <div v-if="activeTab === 'active' && isTracked" class="flex flex-wrap gap-2">
      <Chip
        v-for="item in orderStatusFilters"
        :key="String(item.value)"
        :label="item.label"
        role="button"
        tabindex="0"
        class="shrink-0 whitespace-nowrap px-3.5! py-1.5! text-xs! font-semibold! border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color)"
        :class="
          filter.order_status === item.value
            ? 'bg-primary! text-white! border-primary! shadow-2xs'
            : 'bg-white! text-gray-600! border-gray-200! hover:bg-gray-100! hover:text-gray-900! dark:bg-dark-secondary! dark:text-gray-300! dark:border-white/10! dark:hover:bg-white/5! dark:hover:text-gray-100!'
        "
        @click="setOrderStatus(item.value)"
        @keydown.enter.prevent="setOrderStatus(item.value)"
        @keydown.space.prevent="setOrderStatus(item.value)"
      />
    </div>

    <!-- Active filter chips (removable one by one) -->
    <div v-if="activeFilterChips.length" class="flex flex-wrap items-center gap-2">
      <button
        v-for="chip in activeFilterChips"
        :key="chip.key"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary dark:bg-dark-secondary dark:text-primary-400 cursor-pointer hover:opacity-80"
        @click="chip.clear()"
      >
        <span>{{ chip.label }}</span>
        <i class="pi pi-times text-[10px]!" />
      </button>
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat transaksi..."
    />

    <UiEmptyState
      v-else-if="transactions.length === 0"
      icon="pi pi-receipt"
      :title="
        hasAnyFilter
          ? 'Transaksi tidak ditemukan'
          : activeTab === 'cancelled'
            ? 'Belum ada transaksi dibatalkan'
            : 'Belum ada transaksi'
      "
      :description="
        hasAnyFilter
          ? 'Ubah pencarian atau filter.'
          : activeTab === 'cancelled'
            ? 'Transaksi yang dibatalkan akan tampil di sini.'
            : 'Transaksi dari kasir akan tampil di sini.'
      "
    />

    <!-- Transaction Cards -->
    <div v-else class="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard
        v-for="trx in transactions"
        :key="trx.id"
        :interactive="iscanDetail"
        class="relative overflow-hidden"
        @click="iscanDetail && openDetail(trx)"
      >
        <div class="space-y-3">
          <!-- Top: Code + Source/Mode tags + Single status tag -->
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {{ formatTransactionCode(trx) }}
                </span>
                <Tag
                  v-if="trx.order_source === 'customer_catalog'"
                  value="QR Menu"
                  severity="info"
                  class="text-[11px]!"
                />
                <Tag
                  :value="trx.is_offline ? 'Offline' : 'Online'"
                  :severity="trx.is_offline ? 'secondary' : 'success'"
                  class="text-[11px]!"
                />
              </div>
              <p class="truncate text-sm text-slate-600 dark:text-slate-300">
                {{ trx.customer_name_snapshot || trx.users?.name || trx.cashier?.name || '-' }}
              </p>
            </div>

            <Tag
              :value="trx.is_cancelled ? 'Dibatalkan' : getOrderStatusLabel(trx.order_status)"
              :severity="orderStatusSeverity(trx)"
              class="shrink-0 text-xs!"
            />
          </div>

          <!-- Single meta line: time · item count · payment method -->
          <p class="text-xs text-slate-500 dark:text-slate-400 truncate">
            {{ formatDateTime(trx.created_at) }} · {{ getItemCount(trx) }} item · {{ getPaymentMethodLabel(trx.payment_method) }}
          </p>

          <!-- Total row -->
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
            <span
              class="text-base font-extrabold"
              :class="trx.is_cancelled ? 'text-slate-400 line-through' : 'text-primary dark:text-primary-400'"
            >
              {{ getCurrency(trx.total_amount) }}
            </span>
            <Tag
              v-if="trx.payment_method === 'pending' && !trx.is_cancelled"
              value="Belum dibayar"
              severity="warn"
              class="text-xs!"
            />
            <i v-else class="pi pi-chevron-right text-xs text-gray-400" />
          </div>

          <!-- Active actions only (with clear labels, no dead disabled icons) -->
          <div
            v-if="hasCardActions(trx)"
            class="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-700"
            @click.stop
          >
            <Button
              v-if="canAdvanceTrx(trx)"
              :label="nextOrderStatus(trx)!.label"
              severity="success"
              variant="outlined"
              size="small"
              class="flex-1"
              @click="onAdvanceStatus(trx)"
            />
            <Button
              v-if="canPayTrx(trx)"
              label="Bayar"
              icon="pi pi-wallet"
              severity="warn"
              size="small"
              class="flex-1"
              @click="openPaymentModal(trx)"
            />
            <Button
              v-if="canPrintTrx(trx)"
              label="Cetak"
              icon="pi pi-print"
              severity="secondary"
              variant="outlined"
              size="small"
              class="flex-1"
              @click="openPrintReceipt(trx)"
            />
          </div>
        </div>
      </UiCard>
    </div>

    <UiPagination
      v-model="pagination"
      class="px-0!"
      @page="onPageChange"
    />
  </div>

  <!-- Advanced Filter Dialog -->
  <Dialog
    v-model:visible="showFilterDialog"
    modal
    header="Filter Transaksi"
    class="w-full max-w-md"
  >
    <div class="space-y-4">
      <UiFormGroup label="Tanggal" variant="vertical">
        <DatePicker
          v-model="draftFilter.dateRange"
          selection-mode="range"
          :manual-input="false"
          date-format="dd/mm/yy"
          placeholder="Pilih rentang tanggal"
          show-button-bar
          fluid
        />
      </UiFormGroup>

      <UiFormGroup label="Metode Pembayaran" variant="vertical">
        <Select
          v-model="draftFilter.payment_method"
          :options="paymentMethodOptions"
          option-label="label"
          option-value="value"
          placeholder="Semua metode"
          show-clear
          fluid
        />
      </UiFormGroup>

      <UiFormGroup label="Sumber Pesanan" variant="vertical">
        <Select
          v-model="draftFilter.order_source"
          :options="orderSourceOptions"
          option-label="label"
          option-value="value"
          placeholder="Semua sumber"
          show-clear
          fluid
        />
      </UiFormGroup>

      <UiFormGroup v-if="tables.length" label="Meja" variant="vertical">
        <Select
          v-model="draftFilter.table_id"
          :options="tables"
          option-label="name"
          option-value="id"
          placeholder="Semua meja"
          show-clear
          fluid
        />
      </UiFormGroup>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button
          label="Reset"
          severity="secondary"
          variant="outlined"
          fluid
          @click="resetAdvancedFilters"
        />
        <Button
          label="Terapkan"
          fluid
          @click="applyFilterDialog"
        />
      </div>
    </template>
  </Dialog>

  <ReceiptModal
    v-if="isCanPrint"
    v-model:visibility="showReceiptModal"
    :selected="selectedTransaction"
    @cancel="cancelReceiptModal"
  />

  <PaymentModal
    v-model:visibility="showPaymentModal"
    v-model:paymentMethod="paymentPayload.payment_method"
    v-model:isOffline="paymentPayload.is_offline"
    v-model:cashAmount="paymentPayload.cash_received"
    :totalAmount="paymentPayload.total_amount"
    pick-drawer
    @confirm="confirmPayment"
  />
</template>

<script setup lang="ts">
import { withCashierHint } from '@/modules/cash-session/services/constants.ts';
import { type ReceiptData } from '../utils/receiptGenerator';
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';
import { getErrorMessage, getCurrency, formatDateTime, useDebounce } from '@umkm-pos/ui/helpers/utils';
import {
  getListTransaction,
  getOutletTables,
  patchTransactionStatus,
  patchTransactionPay,
} from '@/modules/transaction/services/api.ts';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import ReceiptModal from '@/modules/transaction/components/ReceiptModal.vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import PaymentModal from '@/modules/transaction/components/PaymentModal.vue';
import { READ, PRINT, CREATE, UPDATE_STATUS } from '@/modules/transaction/services/rbac.ts';
import { getOrderStatusLabel } from '@/modules/transaction/services/status-labels.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/transaction/services/constants.ts';
import {
  formatTransactionCode,
  getOrderSourceLabel,
  getPaymentMethodLabel,
  isOrderTracked,
  nextOrderStatus,
  orderStatusSeverity,
} from '@/modules/transaction/helpers/order.ts';

const router = useRouter();
const outlet = getOutlet();

// RBAC
const isCanPrint = computed(() => isHasPermission(PRINT));
const iscanDetail = computed(() => isHasPermission(READ));
const isCanUpdateStatus = computed(() => isHasPermission(UPDATE_STATUS));
const isCanPay = computed(() => isHasPermission(CREATE));

// Tabs & filters
const activeTab = ref<'active' | 'cancelled'>('active');
const orderStatusFilters = [
  { label: 'Semua', value: null as string | null },
  { label: 'Menunggu', value: 'menunggu_konfirmasi' },
  { label: 'Berjalan', value: 'diterima,diproses,sampai' },
  { label: 'Selesai', value: 'selesai' },
];

const paymentMethodOptions = [
  { label: 'Belum dibayar', value: 'pending' },
  { label: 'Tunai', value: 'cash' },
  { label: 'QRIS', value: 'qris' },
  { label: 'E-Wallet', value: 'e-wallet' },
  { label: 'Kartu Debit', value: 'debit' },
];

const orderSourceOptions = [
  { label: 'POS', value: 'pos' },
  { label: 'QR Menu', value: 'customer_catalog' },
];

// The stored outlet may predate the setting; the list response corrects it.
const isTracked = ref(isOrderTracked({ outlets: outlet }));

const tables = ref<any[]>([]);
const loading = ref(false);
const transactions = ref<any[]>([]);

const filter = ref({
  order_status: null as string | null,
  dateRange: null as (Date | null)[] | null,
  payment_method: null as string | null,
  order_source: null as string | null,
  table_id: null as string | null,
});

const showFilterDialog = ref(false);
const draftFilter = ref({
  dateRange: null as (Date | null)[] | null,
  payment_method: null as string | null,
  order_source: null as string | null,
  table_id: null as string | null,
});

const openFilterDialog = () => {
  draftFilter.value = {
    dateRange: filter.value.dateRange ? [...filter.value.dateRange] : null,
    payment_method: filter.value.payment_method,
    order_source: filter.value.order_source,
    table_id: filter.value.table_id,
  };
  showFilterDialog.value = true;
};

const applyFilterDialog = () => {
  filter.value.dateRange = draftFilter.value.dateRange;
  filter.value.payment_method = draftFilter.value.payment_method;
  filter.value.order_source = draftFilter.value.order_source;
  filter.value.table_id = draftFilter.value.table_id;
  showFilterDialog.value = false;
  applyFilters();
};

const resetAdvancedFilters = () => {
  draftFilter.value = {
    dateRange: null,
    payment_method: null,
    order_source: null,
    table_id: null,
  };
  applyFilterDialog();
};

const activeFilterChips = computed(() => {
  const chips: { key: string; label: string; clear: () => void }[] = [];
  const [from, to] = filter.value.dateRange || [];
  if (from) {
    const label =
      to && !dayjs(from).isSame(dayjs(to), 'day')
        ? `${dayjs(from).format('DD MMM')} – ${dayjs(to).format('DD MMM')}`
        : dayjs(from).format('DD MMM YYYY');
    chips.push({
      key: 'date',
      label,
      clear: () => {
        filter.value.dateRange = null;
        applyFilters();
      },
    });
  }
  if (filter.value.payment_method) {
    chips.push({
      key: 'payment',
      label: getPaymentMethodLabel(filter.value.payment_method),
      clear: () => {
        filter.value.payment_method = null;
        applyFilters();
      },
    });
  }
  if (filter.value.order_source) {
    chips.push({
      key: 'source',
      label: getOrderSourceLabel(filter.value.order_source),
      clear: () => {
        filter.value.order_source = null;
        applyFilters();
      },
    });
  }
  if (filter.value.table_id) {
    const tableName = tables.value.find((t) => t.id === filter.value.table_id)?.name || 'Meja';
    chips.push({
      key: 'table',
      label: tableName,
      clear: () => {
        filter.value.table_id = null;
        applyFilters();
      },
    });
  }
  return chips;
});

const hasAnyFilter = computed(
  () =>
    Boolean(form.value.search.trim()) ||
    (activeTab.value === 'active' && Boolean(filter.value.order_status)) ||
    activeFilterChips.value.length > 0,
);

const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 12,
  totalRecords: 0,
});

const fetchTransaction = async () => {
  try {
    loading.value = true;
    const [from, to] = filter.value.dateRange || [];
    const start_date = from ? dayjs(from).startOf('day').toISOString() : undefined;
    const end_date = to
      ? dayjs(to).endOf('day').toISOString()
      : from
        ? dayjs(from).endOf('day').toISOString()
        : undefined;

    const payload: Record<string, any> = {
      outlet_id: outlet?.id,
      page: pagination.value.page,
      limit: pagination.value.rows,
      is_cancelled: activeTab.value === 'cancelled',
      order_status: activeTab.value === 'active' ? filter.value.order_status || undefined : undefined,
      payment_method: filter.value.payment_method || undefined,
      order_source: filter.value.order_source || undefined,
      table_id: filter.value.table_id || undefined,
      start_date,
      end_date,
      search: form.value.search ? form.value.search.trim() : undefined,
    };

    const response = await getListTransaction(payload);
    const { data, meta } = response?.data?.data || {};

    transactions.value = data || [];
    if (transactions.value.length) isTracked.value = isOrderTracked(transactions.value[0]);
    pagination.value.totalRecords = meta?.total;
    pagination.value.pageCount = meta?.totalPages;
  } catch (error) {
    console.log(error);
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat transaksi.',
    });
  } finally {
    loading.value = false;
  }
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchTransaction();
};

const onTabChange = () => {
  pagination.value.page = 1;
  fetchTransaction();
};

const getItemCount = (trx: any) =>
  (trx.transaction_items || []).reduce((sum: number, item: any) => sum + Number(item.qty || 0), 0);

// Card action visibility (only currently available actions)
const canAdvanceTrx = (trx: any) => Boolean(isCanUpdateStatus.value && nextOrderStatus(trx));
const canPayTrx = (trx: any) => Boolean(isCanPay.value && !trx.is_cancelled && trx.payment_method === 'pending');
const canPrintTrx = (trx: any) => Boolean(isCanPrint.value && !trx.is_cancelled && trx.payment_method !== 'pending');
const hasCardActions = (trx: any) => canAdvanceTrx(trx) || canPayTrx(trx) || canPrintTrx(trx);

// Receipt Modal
const showReceiptModal = ref(false);
const selectedTransaction = ref({} as ReceiptData);

const cancelReceiptModal = () => {
  showReceiptModal.value = false;
};

const openPrintReceipt = (transaction: any) => {
  selectedTransaction.value = transaction;
  showReceiptModal.value = true;
};

// Payment Modal
const { drawerId } = useCashSession();
const showPaymentModal = ref(false);
const paymentTarget = ref<any>(null);
const paymentPayload = ref({
  total_amount: 0,
  payment_method: 'cash',
  cash_received: 0,
  is_offline: false,
});

const openPaymentModal = (transaction: any) => {
  paymentTarget.value = transaction;
  paymentPayload.value = {
    total_amount: Number(transaction.total_amount),
    payment_method: 'cash',
    cash_received: 0,
    is_offline: Boolean(transaction.is_offline),
  };
  showPaymentModal.value = true;
};

const confirmPayment = async () => {
  try {
    showLoading();
    const payload: any = {
      payment_method: paymentPayload.value.payment_method,
      is_offline: paymentPayload.value.is_offline,
      cash_wallet_id: drawerId.value || undefined,
    };
    if (payload.payment_method === 'cash') {
      payload.cash_received = Number(paymentPayload.value.cash_received);
      payload.change_amount = Math.max(0, payload.cash_received - paymentPayload.value.total_amount);
    }
    await patchTransactionPay(paymentTarget.value.id, payload);
    showPaymentModal.value = false;
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Pembayaran berhasil diproses.',
    });
    fetchTransaction();
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: withCashierHint(getErrorMessage(error) || 'Gagal memproses pembayaran.'),
    });
  } finally {
    hideLoading();
  }
};

// Advance status (confirm before marking Selesai)
const runAdvanceStatus = async (transaction: any, nextStatus: string) => {
  try {
    showLoading();
    await patchTransactionStatus(transaction.id, { order_status: nextStatus });
    fetchTransaction();
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memperbarui status.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    hideLoading();
  }
};

const onAdvanceStatus = (transaction: any) => {
  const next = nextOrderStatus(transaction);
  if (!next) return;
  if (next.status === 'selesai') {
    showConfirm({
      header: 'Selesaikan Pesanan?',
      message: `Tandai pesanan ${formatTransactionCode(transaction)} sebagai selesai? Pastikan semua item sudah diterima pelanggan.`,
      rejectLabel: 'Batal',
      acceptLabel: 'Selesaikan',
      type: 'info',
      accept: () => runAdvanceStatus(transaction, next.status),
    });
  } else {
    runAdvanceStatus(transaction, next.status);
  }
};

// Detail navigation
const openDetail = (transaction: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: { id: transaction.id },
  });
};

// Filters & Search
const applyFilters = () => {
  pagination.value.page = 1;
  fetchTransaction();
};

const setOrderStatus = (value: string | null) => {
  filter.value.order_status = value;
  applyFilters();
};

const form = ref({
  search: '',
});

const search = useDebounce(() => {
  pagination.value.page = 1;
  fetchTransaction();
}, 300);

const fetchTables = async () => {
  if (!outlet?.id) return;
  try {
    const res = await getOutletTables(outlet.id);
    tables.value = res?.data?.data || [];
  } catch {
    tables.value = [];
  }
};

onMounted(() => {
  fetchTables();
  fetchTransaction();
});
</script>

<style scoped>
</style>
