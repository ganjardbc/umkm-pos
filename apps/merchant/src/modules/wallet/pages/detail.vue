<template>
  <div class="w-full space-y-6">
    <div class="space-y-4">
      <div class="flex items-center gap-3 min-w-0">
        <Button
          severity="secondary"
          variant="outlined"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="router.push({ name: PREFIX_ROUTE_NAME })"
        />
        <h1 class="flex-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
          {{ wallet?.name || 'Wallet' }}
        </h1>
        <Tag v-if="wallet && !wallet.is_active" value="Nonaktif" severity="secondary" />
      </div>

      <section
        v-if="wallet"
        class="rounded-2xl bg-primary dark:bg-primary-900 border border-transparent dark:border-primary-800 p-4 sm:px-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div class="min-w-0">
          <div class="text-sm font-semibold text-white/90 dark:text-primary-200">
            Saldo · {{ typeLabel }} · {{ wallet.outlet_name || 'Semua outlet' }}
          </div>
          <div class="text-2xl font-extrabold tracking-tight tabular-nums break-words">
            {{ formatCash(wallet.balance) }}
          </div>
        </div>
        <div v-if="canCreate && wallet.is_active" class="grid grid-cols-2 gap-2 shrink-0">
          <!-- Only the colours are overridden, to read on the primary panel -->
          <Button
            label="Catat"
            icon="pi pi-plus"
            class="bg-white! border-white! text-primary-700! hover:bg-primary-50!"
            @click="showMovement = true"
          />
          <Button
            label="Sesuaikan"
            icon="pi pi-sliders-h"
            class="bg-white/15! border-transparent! text-white! hover:bg-white/25!"
            @click="showAdjust = true"
          />
        </div>
      </section>
    </div>

    <section class="space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 class="text-base font-bold text-gray-900 dark:text-gray-50">Riwayat</h2>
        <DatePicker
          v-model="dateRange"
          selection-mode="range"
          :max-date="new Date()"
          date-format="dd M yy"
          placeholder="Semua periode"
          show-icon
          icon-display="input"
          show-button-bar
          :manual-input="false"
          class="w-full sm:w-72"
          aria-label="Periode"
          @update:model-value="applyFilter"
        />
      </div>

      <UiLoading v-if="loading" message="Memuat riwayat..." />

      <UiEmptyState
        v-else-if="!entries.length"
        icon="pi pi-history"
        title="Belum ada catatan"
        description="Penjualan, pengeluaran, dan pindah dana akan muncul di sini."
      />

      <template v-else>
        <div v-for="group in days" :key="group.day" class="space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {{ group.label }}
          </h3>
          <ul class="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dark-secondary divide-y divide-gray-100 dark:divide-gray-800">
            <li v-for="entry in group.entries" :key="entry.id" class="flex items-start gap-3 p-4">
              <span
                aria-hidden="true"
                class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
                :class="
                  entry.direction === 'in'
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                    : 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                "
              >
                <i :class="entry.direction === 'in' ? 'pi pi-arrow-down-left' : 'pi pi-arrow-up-right'" class="text-sm!" />
              </span>

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-bold text-gray-900 dark:text-gray-50">{{ entry.category_name || categoryLabel(entry.category) }}</span>
                  <Tag v-if="entry.reverses_entry_id" value="Koreksi" severity="info" />
                  <Tag v-else-if="entry.is_reversed" value="Dikoreksi" severity="secondary" />
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400">
                  {{ dayjs(entry.occurred_at).format('HH:mm') }} · {{ entry.created_by_name || 'Sistem' }}
                </div>
                <div v-if="entry.note" class="text-xs text-gray-500 dark:text-gray-400 break-words">{{ entry.note }}</div>
              </div>

              <div class="shrink-0 flex flex-col items-end gap-1">
                <span
                  class="text-base font-extrabold tabular-nums"
                  :class="[
                    entry.direction === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
                    { 'line-through opacity-60': entry.is_reversed },
                  ]"
                >
                  {{ entry.direction === 'in' ? '+' : '−' }}{{ formatCash(entry.amount) }}
                </span>
                <Button
                  v-if="canReverse(entry)"
                  label="Koreksi"
                  icon="pi pi-undo"
                  severity="secondary"
                  variant="text"
                  size="small"
                  :disabled="reversing"
                  @click="confirmReverse(entry)"
                />
              </div>
            </li>
          </ul>
        </div>
      </template>
    </section>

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
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getWalletBalances, getWalletEntries, reverseEntry, type Wallet, type WalletEntry } from '@/modules/wallet/services/api.ts';
import { categoryLabel, WALLET_TYPES } from '@/modules/wallet/services/categories.ts';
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

const typeLabel = computed(() => WALLET_TYPES.find((t) => t.value === wallet.value?.type)?.label);

// The entries come newest first, so each day is one run.
const days = computed(() => {
  const yesterday = dayjs().subtract(1, 'day');
  const label = (at: string) => {
    if (dayjs(at).isSame(dayjs(), 'day')) return 'Hari ini';
    if (dayjs(at).isSame(yesterday, 'day')) return 'Kemarin';
    return new Date(at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };
  const groups: { day: string; label: string; entries: WalletEntry[] }[] = [];
  for (const entry of entries.value) {
    const key = dayjs(entry.occurred_at).format('YYYY-MM-DD');
    const last = groups[groups.length - 1];
    if (last?.day === key) last.entries.push(entry);
    else groups.push({ day: key, label: label(entry.occurred_at), entries: [entry] });
  }
  return groups;
});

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
