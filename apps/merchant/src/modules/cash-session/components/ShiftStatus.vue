<template>
  <div class="space-y-4">
    <!-- Loading -->
    <UiCard v-if="!loaded">
      <UiLoading message="Memuat..." />
    </UiCard>

    <!-- Load error: distinguish from empty / no shift -->
    <UiCard v-else-if="loadError" class="py-10 text-center">
      <div class="flex flex-col items-center gap-3">
        <i class="pi pi-exclamation-circle text-3xl text-red-500" />
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Data shift gagal dimuat. Periksa koneksi lalu coba lagi.
        </p>
        <Button label="Coba Lagi" icon="pi pi-refresh" size="small" @click="retryFetch" />
      </div>
    </UiCard>

    <!-- Shift Open -->
    <template v-else-if="isOpen">
      <Message
        v-if="!isUserInShift && !isUserRemovedFromShift"
        severity="info"
        icon="pi pi-info-circle"
      >
        <b>Anda bukan kasir bertugas saat ini.</b><br>
        <span class="text-sm">
          Untuk ikut bertugas, minta penanggung jawab menambahkan Anda.
        </span>
      </Message>

      <Message
        v-if="isUserRemovedFromShift"
        severity="warn"
        icon="pi pi-info-circle"
      >
        <b>Anda telah dikeluarkan dari kasir bertugas.</b><br>
        <span class="text-sm">
          Hubungi penanggung jawab untuk mengaktifkan kembali.
        </span>
      </Message>

      <Message
        v-if="overdue"
        severity="warn"
        icon="pi pi-exclamation-triangle"
      >
        <b>Kasir belum ditutup?</b><br>
        <span class="text-sm">
          Shift ini sudah berjalan {{ durationText }}.
        </span>
      </Message>

      <UiCard>
        <div class="space-y-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <span class="w-3 h-3 rounded-full bg-green-500 shrink-0" />
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-base font-semibold">Shift Sedang Berjalan</span>
                  <Tag :value="durationText" severity="success" class="text-xs!" />
                </div>
                <div class="text-sm text-gray-500 dark:text-gray-400">
                  Dibuka oleh {{ currentShift.shift_owner?.name || '-' }} · pukul {{ formatTime(currentShift.start_time) }}
                </div>
              </div>
            </div>
            <Button
              v-if="canClose"
              label="Tutup Kasir"
              severity="danger"
              class="w-full md:w-auto"
              :disabled="loading"
              @click="startClose"
            />
          </div>

          <div class="grid grid-cols-2 gap-4 pt-3 border-t border-gray-200 dark:border-gray-700">
            <div>
              <div class="text-xs text-gray-500 dark:text-gray-400">Kas Awal</div>
              <div class="text-base font-bold text-gray-900 dark:text-gray-50">
                {{ formatCash(currentShift.opening_cash) }}
              </div>
            </div>
            <div class="text-right">
              <div class="text-xs text-gray-500 dark:text-gray-400">Transaksi Aktif</div>
              <div class="text-base font-bold text-gray-900 dark:text-gray-50">
                {{ currentShift.total_transactions ?? 0 }}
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
                  +{{ formatCash(currentShift.total_cash_in ?? 0) }} masuk · −{{ formatCash(currentShift.total_cash_out ?? 0) }} keluar
                </div>
              </div>
            </div>
            <i class="pi pi-chevron-right text-xs text-gray-400 shrink-0" />
          </button>
        </div>
      </UiCard>
    </template>

    <!-- Shift Closed, shift not required -->
    <UiCard v-else-if="!shiftRequired">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-lock"
        severity="info"
        title="Buka/tutup kasir tidak diwajibkan"
        description="Outlet ini langsung berjualan tanpa membuka kasir, jadi kas tidak dicatat."
      />
    </UiCard>

    <!-- Shift Closed, shift required: status card + LastShiftCard or ShiftGuide -->
    <template v-else>
      <UiCard>
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-gray-400 shrink-0" />
              <span class="text-base font-semibold">Belum ada shift berjalan</span>
            </div>
            <p class="text-sm text-gray-500 dark:text-gray-400">
              {{ closedHint }}
            </p>
          </div>
          <Button
            v-if="canOpen"
            label="Buka Kasir"
            icon="pi pi-play"
            class="w-full md:w-auto shrink-0"
            :disabled="loading"
            @click="startOpen"
          />
        </div>
      </UiCard>

      <LastShiftCard v-if="lastShift && lastShift !== 'none'" :shift="lastShift" />
      <ShiftGuide v-else-if="lastShift === 'none'" />
    </template>

    <CashDialog
      v-model:visible="cashVisible"
      :mode="cashMode || 'open'"
      :suggested-opening="suggestedOpening"
      :unpaid-count="unpaidCount"
      :submit="cashMode === 'close' ? handleCloseShift : handleOpenShift"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
import LastShiftCard, { type LastShiftData } from '@/modules/cash-session/components/LastShiftCard.vue';
import ShiftGuide from '@/modules/cash-session/components/ShiftGuide.vue';
import { useShift } from '@/modules/cash-session/composables/useShift.ts';
import { isHasPermission } from '@/helpers/auth.ts';
import { CREATE, UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/cash-session/services/constants.ts';
import { formatCash, formatShiftDuration, isShiftOverdue } from '@/modules/cash-session/helpers/summary.ts';
import { formatTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import * as shiftApi from '@/modules/cash-session/services/api.ts';

const props = defineProps({
  outletId: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(['shift-loaded']);
const router = useRouter();

const {
  shiftRequired,
  isUserInShift,
  isUserRemovedFromShift,
  canCloseShift,
  currentShift,
  loading,
  fetchShiftSetting,
  fetchShift,
  fetchShiftParticipants,
} = useShift();

const isOpen = computed(() => currentShift.status === 'open');
const canOpen = computed(() => isHasPermission(CREATE));
const canClose = computed(() => isHasPermission(UPDATE) && canCloseShift.value);

// Elapsed time & overdue (>= 12h), refreshed once a minute.
const nowMs = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
const durationText = computed(() => formatShiftDuration(currentShift.start_time, nowMs.value));
const overdue = computed(() => isOpen.value && isShiftOverdue(currentShift.start_time, nowMs.value));

const loaded = ref(false);
const loadError = ref(false);
// 'none' = outlet has never had a closed shift; undefined = not loaded or lookup failed.
const lastShift = ref<LastShiftData | 'none' | undefined>(undefined);

const closedHint = computed(() => {
  if (!canOpen.value) return 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.';
  if (lastShift.value === 'none') return 'Buka kasir untuk memulai shift pertama di outlet ini.';
  if (lastShift.value) return 'Cocokkan uang di laci dengan kas akhir di bawah, lalu buka kasir.';
  return 'Buka kasir untuk mulai menerima transaksi. Kas awal terisi dari kas akhir terakhir dan bisa Anda ubah.';
});

const fetchLastClosedShift = async () => {
  try {
    const res = await shiftApi.getListShift({
      outlet_id: props.outletId,
      status: 'closed',
      page: 1,
      limit: 1,
    });
    const list: any[] = res?.data?.data?.data || [];
    const latest = list[0];
    if (!latest?.id) {
      lastShift.value = 'none';
      return;
    }
    const detailRes = await shiftApi.getDetailShift(latest.id);
    const detail = detailRes?.data?.data || latest;
    let participants = detail.participants || [];
    if (!participants.length) {
      try {
        const partRes = await shiftApi.getShiftParticipants(latest.id);
        participants = partRes?.data?.data?.data || [];
      } catch {
        participants = [];
      }
    }
    lastShift.value = { ...detail, participants };
  } catch {
    lastShift.value = undefined;
  }
};

const fetchOutletShift = async () => {
  loadError.value = false;
  nowMs.value = Date.now();
  try {
    await fetchShiftSetting(props.outletId);
    let shiftData: any = {};
    try {
      const response = await shiftApi.getOutletShift(props.outletId);
      shiftData = response?.data?.data || {};
    } catch (error: any) {
      if (error?.response?.status === 404) {
        currentShift.status = 'closed';
        await fetchLastClosedShift();
        return;
      }
      throw error;
    }

    if (shiftData?.id) {
      await fetchShift({ shiftId: shiftData.id });
      await fetchShiftParticipants({ shiftId: shiftData.id });
      emit('shift-loaded', shiftData);
    }

    if (currentShift.status !== 'open') {
      await fetchLastClosedShift();
    } else {
      lastShift.value = undefined;
    }
  } catch (error) {
    console.error('Failed to fetch outlet shift:', error);
    loadError.value = true;
  } finally {
    loaded.value = true;
  }
};

const retryFetch = () => {
  loaded.value = false;
  fetchOutletShift();
};

const cashMode = ref<'open' | 'close' | null>(null);
const suggestedOpening = ref<number | null>(null);
const unpaidCount = ref<number | null>(null);

const startClose = async () => {
  unpaidCount.value = await shiftApi.getUnpaidCount(props.outletId);
  cashMode.value = 'close';
};

// Load before the dialog shows so the prefill is ready when it opens.
const startOpen = async () => {
  suggestedOpening.value = await shiftApi.getLastClosingCash(props.outletId);
  cashMode.value = 'open';
};

const cashVisible = computed({
  get: () => cashMode.value !== null,
  set: (v) => { if (!v) cashMode.value = null; },
});

// Errors propagate to CashDialog, which shows them and keeps the form open.
const handleOpenShift = async (openingCash: number) => {
  const response = await shiftApi.openShift({
    outlet_id: props.outletId,
    opening_cash: openingCash,
  });
  const newShift = response?.data?.data;
  if (newShift?.id) {
    await fetchOutletShift();
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir berhasil dibuka',
    });
  }
  return newShift;
};

const handleCloseShift = async (closingCash: number) => {
  const shiftId = currentShift.id;
  const response = await shiftApi.closeShift(shiftId, { closing_cash: closingCash });
  const closed = response?.data?.data;
  // Reload the closed shift itself and refresh lastShift card for the page behind.
  await fetchShift({ shiftId });
  await fetchLastClosedShift();
  showToast({
    type: 'success',
    title: 'Sukses',
    message: 'Kasir berhasil ditutup',
  });
  return closed;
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
    if (newOutletId) fetchOutletShift();
  },
  { immediate: true },
);
</script>
