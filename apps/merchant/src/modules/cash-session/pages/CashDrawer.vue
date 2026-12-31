<template>
  <div class="w-full space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.back()"
      />
      <div class="min-w-0 flex-1">
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">Kas Laci</h1>
        <p v-if="!loading && session" class="text-xs text-gray-500 dark:text-gray-400 truncate">
          Dibuka {{ session.opened_by?.name || '-' }} · {{ formatDateTime(session.opened_at) }}
        </p>
      </div>
      <Button
        v-if="!loading && session"
        icon="pi pi-refresh"
        severity="secondary"
        variant="outlined"
        size="small"
        aria-label="Perbarui"
        title="Perbarui"
        :loading="refreshing"
        @click="onRefresh"
      />
      <DrawerSelect v-if="!loading" class="w-full sm:w-56" />
    </div>

    <UiLoading v-if="loading" message="Memuat kas laci..." />

    <UiCard v-else-if="loadError" class="py-10 text-center">
      <div class="flex flex-col items-center gap-3">
        <i class="pi pi-exclamation-circle text-3xl text-red-500" />
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Data kas laci gagal dimuat. Periksa koneksi lalu coba lagi.
        </p>
        <Button label="Coba Lagi" icon="pi pi-refresh" size="small" @click="reload" />
      </div>
    </UiCard>

    <UiCard v-else-if="needsDrawer">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-inbox"
        severity="info"
        title="Pilih laci kasir"
        description="Outlet ini punya lebih dari satu laci. Pilih laci yang dipakai perangkat ini."
      />
    </UiCard>

    <UiCard v-else-if="!session">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-wallet"
        :severity="cashSessionRequired ? 'warn' : 'info'"
        :title="cashSessionRequired ? 'Kasir belum dibuka' : 'Kas laci tidak dihitung'"
        :description="
          cashSessionRequired
            ? 'Buka kasir terlebih dahulu untuk mencatat kas masuk dan kas keluar.'
            : 'Outlet ini tidak mewajibkan buka/tutup kasir. Penjualan tunai tetap masuk saldo laci.'
        "
      >
        <template v-if="cashSessionRequired" #actions>
          <Button
            label="Ke Halaman Kasir"
            icon="pi pi-arrow-right"
            class="mt-6"
            @click="router.push(PREFIX_ROUTE_PATH)"
          />
        </template>
      </UiEmptyState>
    </UiCard>

    <template v-else>
      <div class="grid gap-4 items-start lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
        <div class="lg:sticky lg:top-[80px]">
          <UiCard class="p-0! gap-0! overflow-hidden">
            <div class="bg-primary-700 dark:bg-primary-900 text-white p-5 space-y-1">
              <!-- Hitung buta: tanpa izin cash_session.view_expected, kas seharusnya tidak tampil sebelum kasir ditutup. -->
              <template v-if="hasLiveExpected">
                <div class="text-sm text-white/85">Uang yang seharusnya ada di laci</div>
                <div class="text-3xl font-extrabold tracking-tight tabular-nums break-words">
                  {{ formatCash(session.expected_cash_live) }}
                </div>
              </template>
              <template v-else>
                <div class="flex items-center gap-2 text-lg font-extrabold">
                  <i class="pi pi-eye-slash" aria-hidden="true" />
                  Hitung uang di laci dulu
                </div>
                <p class="text-sm text-white/85">Angka sistem muncul setelah kas akhir diisi saat tutup kasir.</p>
              </template>
            </div>

            <dl class="px-5 py-3 text-sm divide-y divide-gray-100 dark:divide-gray-700">
              <div v-for="row in rows" :key="row.label" class="flex items-center justify-between gap-3 py-2.5">
                <dt class="text-gray-600 dark:text-gray-300">{{ row.label }}</dt>
                <dd class="font-bold tabular-nums" :class="row.tone">{{ row.sign }}{{ formatCash(row.amount) }}</dd>
              </div>
            </dl>

            <div v-if="canRecordCash" class="grid grid-cols-2 gap-2.5 px-5 pb-5">
              <Button label="Kas Masuk" icon="pi pi-arrow-down-left" fluid @click="openCashEntry('in')" />
              <Button
                label="Kas Keluar"
                icon="pi pi-arrow-up-right"
                severity="secondary"
                variant="outlined"
                fluid
                @click="openCashEntry('out')"
              />
            </div>
          </UiCard>
        </div>

        <CashEntryList :entries="session.cash_entries" />
      </div>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :initial-type="cashEntryType"
        :submit="(data) => addWalletEntry(session!.wallet.id, data)"
        :outlet-id="outlet.id"
        @saved="refresh"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_PATH } from '@/modules/cash-session/services/constants.ts';
import { addWalletEntry } from '@/modules/cash-session/services/api.ts';
import { calcCashSales, formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/cash-session/components/CashEntryList.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const router = useRouter();
const outlet = getOutlet();

const { session, needsDrawer, cashSessionRequired, loadError, load, refresh } = useCashSession();

const loading = ref(true);
const showCashEntry = ref(false);
const cashEntryType = ref<'in' | 'out'>('in');

const hasLiveExpected = computed(() => session.value?.expected_cash_live != null);
const GREEN = 'text-emerald-600 dark:text-emerald-400';
const RED = 'text-red-600 dark:text-red-400';
const PLAIN = 'text-gray-900 dark:text-gray-50';
const rows = computed(() => {
  const s = session.value;
  if (!s) return [];
  const moved = (label: string, amount: number, sign: string, tone: string) =>
    amount > 0 ? { label, amount, sign, tone } : { label, amount, sign: '', tone: PLAIN };
  // Sales would give the hidden expected cash away.
  const sales = hasLiveExpected.value ? calcCashSales({ ...s, expected_cash: s.expected_cash_live }) ?? 0 : null;
  return [
    { label: 'Kas awal', amount: s.opening_cash, sign: '', tone: PLAIN },
    ...(sales === null ? [] : [moved('Penjualan tunai', sales, '+', GREEN)]),
    moved('Kas masuk', s.total_cash_in, '+', GREEN),
    moved('Kas keluar', s.total_cash_out, '−', RED),
  ];
});
const canRecordCash = computed(() => Boolean(session.value) && isHasPermission(UPDATE));

const openCashEntry = (type: 'in' | 'out') => {
  cashEntryType.value = type;
  showCashEntry.value = true;
};

const reload = async () => {
  loading.value = true;
  await load(outlet?.id);
  loading.value = false;
};

const refreshing = ref(false);
const onRefresh = async () => {
  refreshing.value = true;
  await refresh();
  refreshing.value = false;
};

onMounted(reload);
</script>
