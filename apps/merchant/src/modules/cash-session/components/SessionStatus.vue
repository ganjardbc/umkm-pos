<template>
  <div class="space-y-4">
    <DrawerSelect v-if="loadedOutletId === outletId" class="w-full sm:w-64" @changed="fetchLastSession" />

    <!-- Loading -->
    <UiCard v-if="loadedOutletId !== outletId">
      <UiLoading message="Memuat..." />
    </UiCard>

    <!-- Load error: distinguish from empty / no session -->
    <UiCard v-else-if="loadError" class="py-10 text-center">
      <div class="flex flex-col items-center gap-3">
        <i class="pi pi-exclamation-circle text-3xl text-red-500" />
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Data kasir gagal dimuat. Periksa koneksi lalu coba lagi.
        </p>
        <Button label="Coba Lagi" icon="pi pi-refresh" size="small" @click="fetchStatus" />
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

    <!-- Session Open -->
    <template v-else-if="session">
      <Message
        v-if="overdue"
        severity="warn"
        icon="pi pi-exclamation-triangle"
      >
        <b>Kasir belum ditutup?</b><br>
        <span class="text-sm">
          Kasir sudah terbuka {{ durationText }}.
        </span>
      </Message>

      <UiCard>
        <div class="space-y-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <span class="w-3 h-3 rounded-full bg-green-500 shrink-0" />
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-base font-semibold">Kasir Sedang Buka</span>
                  <Tag :value="durationText" severity="success" class="text-xs!" />
                </div>
                <div class="text-sm text-gray-500 dark:text-gray-400">
                  Dibuka oleh {{ session.opened_by?.name || '-' }} · pukul {{ formatTime(session.opened_at) }}
                </div>
              </div>
            </div>
            <Button
              v-if="canClose"
              label="Tutup Kasir"
              severity="danger"
              class="w-full md:w-auto"
              @click="startClose"
            />
          </div>

          <div class="grid grid-cols-2 gap-4 pt-3 border-t border-gray-200 dark:border-gray-700">
            <div>
              <div class="text-xs text-gray-500 dark:text-gray-400">Kas Awal</div>
              <div class="text-base font-bold text-gray-900 dark:text-gray-50">
                {{ formatCash(session.opening_cash) }}
              </div>
            </div>
            <div class="text-right">
              <div class="text-xs text-gray-500 dark:text-gray-400">Transaksi</div>
              <div class="text-base font-bold text-gray-900 dark:text-gray-50">
                {{ session.total_transactions }}
              </div>
            </div>
          </div>

          <!-- Shortcut to dedicated Kas Laci page -->
          <button
            type="button"
            class="w-full pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3 text-left cursor-pointer group"
            @click="router.push({ name: `${PREFIX_ROUTE_NAME}-cash` })"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-lg bg-primary-50 dark:bg-dark flex items-center justify-center text-primary dark:text-primary-400 shrink-0">
                <i class="pi pi-wallet text-sm!" />
              </div>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 group-hover:text-primary dark:group-hover:text-primary-400">
                  Kas Laci
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                  +{{ formatCash(session.total_cash_in) }} masuk · −{{ formatCash(session.total_cash_out) }} keluar
                </div>
              </div>
            </div>
            <i class="pi pi-chevron-right text-xs text-gray-400 shrink-0" />
          </button>
        </div>
      </UiCard>
    </template>

    <!-- Session Closed, session not required -->
    <UiCard v-else-if="!cashSessionRequired">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-lock"
        severity="info"
        title="Buka/tutup kasir tidak diwajibkan"
        description="Outlet ini langsung berjualan tanpa membuka kasir. Penjualan tunai tetap masuk saldo laci, tetapi uangnya tidak dihitung per sesi."
      />
    </UiCard>

    <!-- Session Closed, session required: status card + LastSessionCard or SessionGuide -->
    <template v-else>
      <UiCard>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-gray-400 shrink-0" />
              <span class="text-base font-semibold">Kasir belum dibuka</span>
            </div>
            <p class="text-sm text-gray-500 dark:text-gray-400">
              {{ closedHint }}
            </p>
          </div>
          <Button
            v-if="canClose && lastSession && lastSession !== 'none'"
            label="Setor / Ambil Uang"
            icon="pi pi-wallet"
            severity="secondary"
            variant="outlined"
            class="w-full md:w-auto shrink-0 md:ml-auto"
            @click="showMoveMoney = true"
          />
          <Button
            v-if="canOpen"
            label="Buka Kasir"
            icon="pi pi-play"
            class="w-full md:w-auto shrink-0"
            @click="cashMode = 'open'"
          />
          <Button
            v-else
            label="Muat Ulang"
            icon="pi pi-refresh"
            severity="secondary"
            variant="outlined"
            class="w-full md:w-auto shrink-0"
            @click="fetchStatus"
          />
        </div>
      </UiCard>

      <LastSessionCard v-if="lastSession && lastSession !== 'none'" :session="lastSession" />
      <SessionGuide v-else-if="lastSession === 'none'" />
    </template>

    <CashEntryDialog
      v-if="lastSession && lastSession !== 'none'"
      v-model:visible="showMoveMoney"
      :outlet-id="outletId"
      initial-type="out"
      :submit="(data) => addWalletEntry((lastSession as LastSessionData).wallet.id, data)"
      @saved="fetchStatus"
    />

    <CashDialog
      v-model:visible="cashVisible"
      :mode="cashMode || 'open'"
      :suggested-opening="suggestedOpening"
      :previous-uncounted="previousUncounted"
      :unpaid-count="unpaidCount"
      :submit="cashMode === 'close' ? handleClose : handleOpen"
      @update:visible="(v: boolean) => !v && fetchStatus()"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import LastSessionCard, { type LastSessionData } from '@/modules/cash-session/components/LastSessionCard.vue';
import SessionGuide from '@/modules/cash-session/components/SessionGuide.vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { isHasPermission } from '@/helpers/auth.ts';
import { CREATE, UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/cash-session/services/constants.ts';
import { formatCash, formatSessionDuration, isSessionOverdue } from '@/modules/cash-session/helpers/summary.ts';
import { formatTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import {
  addWalletEntry,
  closeCashSession,
  getDetailCashSession,
  getListCashSession,
  getUnpaidCount,
} from '@/modules/cash-session/services/api.ts';

const props = defineProps({
  outletId: {
    type: String,
    required: true,
  },
});

const router = useRouter();

const {
  loadedOutletId,
  session,
  cashSessionRequired,
  suggestedOpening,
  previousUncounted,
  loadError,
  drawerId,
  needsDrawer,
  load,
  open,
} = useCashSession();

const canOpen = computed(() => isHasPermission(CREATE));
const canClose = computed(() => isHasPermission(UPDATE));

// Elapsed time & overdue (>= 12h), refreshed once a minute.
const nowMs = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
const durationText = computed(() => formatSessionDuration(session.value?.opened_at || '', nowMs.value));
const overdue = computed(() => isSessionOverdue(session.value?.opened_at || '', nowMs.value));

// 'none' = outlet has never had a closed session; undefined = not loaded or lookup failed.
const lastSession = ref<LastSessionData | 'none' | undefined>(undefined);

const closedHint = computed(() => {
  if (!canOpen.value) return 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.';
  if (lastSession.value === 'none') return 'Buka kasir untuk memulai sesi pertama di outlet ini.';
  if (previousUncounted.value) return 'Sesi sebelumnya belum dihitung. Hitung uang di laci sebelum membuka kasir.';
  if (lastSession.value) return 'Cocokkan uang di laci dengan catatan di bawah, lalu buka kasir.';
  return 'Buka kasir untuk mulai menerima transaksi.';
});

// Needed only while the drawer is closed.
const fetchLastSession = async () => {
  // "Setor / Ambil Uang" writes to this session's drawer: never keep one of another drawer.
  if (lastSession.value !== 'none' && lastSession.value?.wallet.id !== drawerId.value) lastSession.value = undefined;
  if (loadError.value || session.value || needsDrawer.value || !cashSessionRequired.value) return;
  const drawer = drawerId.value;
  try {
    const res = await getListCashSession({
      outlet_id: props.outletId,
      wallet_id: drawer,
      status: 'closed',
      page: 1,
      limit: 1,
    });
    if (drawer !== drawerId.value) return;
    const latest = res?.data?.data?.data?.[0];
    if (!latest?.id) {
      lastSession.value = 'none';
      return;
    }
    const detail = await getDetailCashSession(latest.id);
    if (drawer !== drawerId.value) return;
    lastSession.value = detail?.data?.data || latest;
  } catch {
    if (drawer !== drawerId.value) return;
    lastSession.value = undefined;
  }
};

const fetchStatus = async () => {
  nowMs.value = Date.now();
  await load(props.outletId);
  await fetchLastSession();
};

const showMoveMoney = ref(false);
const cashMode = ref<'open' | 'close' | null>(null);
const unpaidCount = ref<number | null>(null);

const startClose = async () => {
  unpaidCount.value = await getUnpaidCount(props.outletId);
  cashMode.value = 'close';
};

const cashVisible = computed({
  get: () => cashMode.value !== null,
  set: (v) => { if (!v) cashMode.value = null; },
});

// Errors propagate to CashDialog, which shows them and keeps the form open.
const handleOpen = async (openingCash: number) => {
  const opened = await open(props.outletId, openingCash);
  showToast({ type: 'success', title: 'Sukses', message: 'Kasir berhasil dibuka' });
  return opened;
};

// The status is refreshed when the dialog closes, so its summary stays on screen.
const handleClose = async (closingCash: number) => {
  const response = await closeCashSession(session.value!.id, { closing_cash: closingCash });
  showToast({ type: 'success', title: 'Sukses', message: 'Kasir berhasil ditutup' });
  return response?.data?.data;
};

onMounted(() => {
  timer = setInterval(() => { nowMs.value = Date.now(); }, 60_000);
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

// Also covers the first load.
watch(
  () => props.outletId,
  (newOutletId) => {
    if (newOutletId) fetchStatus();
  },
  { immediate: true },
);
</script>
