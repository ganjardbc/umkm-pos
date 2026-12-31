<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
        {{ wallet?.name || 'Wallet' }}
      </h1>
    </div>

    <UiCard v-if="wallet">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs text-gray-500 dark:text-gray-400">Saldo · {{ wallet.outlet_name || 'Semua outlet' }}</div>
          <div
            class="text-2xl font-extrabold tabular-nums"
            :class="wallet.balance < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50'"
          >
            {{ formatCash(wallet.balance) }}
          </div>
        </div>
        <Tag v-if="!wallet.is_active" value="Nonaktif" severity="secondary" class="self-start sm:self-center" />
        <div v-else-if="canCreate" class="grid grid-cols-2 gap-2 shrink-0">
          <Button label="Catat" icon="pi pi-plus" @click="showMovement = true" />
          <Button label="Sesuaikan" severity="secondary" variant="outlined" @click="showAdjust = true" />
        </div>
      </div>
    </UiCard>

    <DatePicker
      v-model="dateRange"
      selection-mode="range"
      :max-date="new Date()"
      date-format="dd M yy"
      placeholder="Pilih periode"
      show-icon
      icon-display="input"
      show-button-bar
      :manual-input="false"
      class="w-full sm:w-72"
      @update:model-value="applyFilter"
    />

    <UiLoading v-if="loading" message="Memuat riwayat..." />

    <UiEmptyState
      v-else-if="!entries.length"
      icon="pi pi-history"
      title="Belum ada catatan"
      description="Penjualan, pengeluaran, dan pindah dana akan muncul di sini."
    />

    <UiCard v-else>
      <ul class="divide-y divide-gray-100 dark:divide-gray-700">
        <li v-for="entry in entries" :key="entry.id" class="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-50">{{ entry.category_name || categoryLabel(entry.category) }}</span>
              <Tag v-if="entry.reverses_entry_id" value="Koreksi" severity="info" />
              <Tag v-else-if="entry.is_reversed" value="Dikoreksi" severity="secondary" />
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              {{ dayjs(entry.occurred_at).format('DD MMM YYYY HH:mm') }} · {{ entry.created_by_name || 'Sistem' }}
            </div>
            <div v-if="entry.note" class="text-xs text-gray-500 dark:text-gray-400 break-words">{{ entry.note }}</div>
          </div>
          <div class="shrink-0 flex flex-col items-end gap-1">
            <span
              class="text-sm font-extrabold tabular-nums"
              :class="entry.direction === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'"
            >
              {{ entry.direction === 'in' ? '+' : '−' }}{{ formatCash(entry.amount) }}
            </span>
            <Button
              v-if="canReverse(entry)"
              label="Koreksi"
              severity="secondary"
              variant="text"
              size="small"
              :disabled="reversing"
              @click="confirmReverse(entry)"
            />
          </div>
        </li>
      </ul>
    </UiCard>

    <UiPagination v-model="pagination" class="px-0!" @page="onPage" />

    <template v-if="wallet">
      <MovementDialog v-model:visible="showMovement" :wallets="activeWallets" :wallet-id="wallet.id" @saved="reload" />
      <AdjustDialog v-model:visible="showAdjust" :wallet="wallet" @saved="reload" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import dayjs from 'dayjs';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getWalletBalances, getWalletEntries, reverseEntry, type Wallet, type WalletEntry } from '@/modules/wallet/services/api.ts';
import { categoryLabel } from '@/modules/wallet/services/categories.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/wallet/services/constants.ts';
import { CREATE, MANAGE } from '@/modules/wallet/services/rbac.ts';
import MovementDialog from '@/modules/wallet/components/MovementDialog.vue';
import AdjustDialog from '@/modules/wallet/components/AdjustDialog.vue';

const route = useRoute();
const router = useRouter();
const outlet = getOutlet();
const canCreate = isHasPermission(CREATE);
const canManage = isHasPermission(MANAGE);
const reversing = ref(false);
const walletId = String(route.params.id);

const wallets = ref<Wallet[]>([]);
const wallet = computed(() => wallets.value.find((w) => w.id === walletId));
const activeWallets = computed(() => wallets.value.filter((w) => w.is_active));
const entries = ref<WalletEntry[]>([]);
const loading = ref(true);
const pagination = ref({ page: 1, pageCount: 0, rows: 20, totalRecords: 0 });
const dateRange = ref<Date[] | null>(null);
const showMovement = ref(false);
const showAdjust = ref(false);

const day = (value?: Date | null) => (value ? dayjs(value).format('YYYY-MM-DD') : undefined);
const fail = (error: unknown) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Riwayat gagal dimuat' });

const loadEntries = async () => {
  loading.value = true;
  const [from, to] = dateRange.value || [];
  try {
    const { data, meta } = await getWalletEntries(walletId, {
      page: pagination.value.page,
      limit: pagination.value.rows,
      date_from: day(from),
      date_to: day(to ?? from),
    });
    entries.value = data;
    pagination.value.totalRecords = meta.total;
    pagination.value.pageCount = meta.totalPages;
  } catch (error) {
    fail(error);
  } finally {
    loading.value = false;
  }
};

const applyFilter = () => {
  pagination.value.page = 1;
  loadEntries();
};
const onPage = (event: any) => {
  pagination.value.page = event.page + 1;
  loadEntries();
};

const loadWallets = async () => {
  try {
    // Inactive ones too: their history stays readable.
    wallets.value = await getWalletBalances(outlet.id, true);
    // Not at this outlet (e.g. after switching outlets): back to the list.
    if (!wallet.value) router.replace({ name: PREFIX_ROUTE_NAME });
  } catch (error) {
    fail(error);
  }
};

const reload = () => {
  loadWallets();
  applyFilter();
};

// The API refuses the rest: sales are cancelled, drawer differences are recounted.
const canReverse = (entry: WalletEntry) =>
  canManage &&
  Boolean(wallet.value?.is_active) &&
  !entry.reverses_entry_id &&
  !entry.is_reversed &&
  !['penjualan', 'refund', 'selisih_kas'].includes(entry.category);

const reverse = async (entry: WalletEntry) => {
  reversing.value = true;
  try {
    await reverseEntry(entry.id);
    showToast({ type: 'success', title: 'Sukses', message: 'Catatan dikoreksi' });
    reload();
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Koreksi gagal' });
  } finally {
    reversing.value = false;
  }
};

const confirmReverse = (entry: WalletEntry) =>
  showConfirm({
    header: 'Koreksi Catatan',
    message: `Batalkan ${entry.category_name || categoryLabel(entry.category)} ${formatCash(entry.amount)}?${
      entry.transfer_id ? ' Kedua sisi pindah dana ikut dibatalkan.' : ''
    } Catatan lama tetap terlihat di riwayat.`,
    rejectLabel: 'Batal',
    acceptLabel: 'Koreksi',
    type: 'warn',
    accept: () => {
      reverse(entry);
    },
  });

onMounted(reload);
</script>
