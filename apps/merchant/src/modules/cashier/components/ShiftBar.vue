<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-2.5 min-w-0">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Kasir
      </h1>

      <div
        v-if="showStatus"
        class="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border border-gray-200/90 bg-white px-3 py-1 text-xs shadow-2xs dark:border-white/10 dark:bg-dark-secondary"
      >
        <span class="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-gray-50">
          <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span class="truncate max-w-36">{{ currentShift.shift_owner?.name || 'Buka' }}</span>
        </span>
        <span class="text-gray-300 dark:text-white/15">•</span>
        <span class="text-gray-500 dark:text-gray-400">
          {{ formatTime(currentShift.start_time) }}
        </span>
        <span class="text-gray-300 dark:text-white/15">•</span>
        <span class="text-gray-500 dark:text-gray-400">
          {{ currentShift.total_transactions || 0 }} trx
        </span>
        <span class="hidden sm:inline text-gray-300 dark:text-white/15">•</span>
        <span class="hidden sm:inline text-gray-500 dark:text-gray-400">
          Kas {{ formatCash(currentShift.opening_cash) }}
        </span>
      </div>
    </div>

    <div v-if="showStatus && canUpdate" class="flex items-center gap-2 shrink-0">
      <Button
        v-if="isShiftUserCanManage"
        label="Catat Kas"
        icon="pi pi-wallet"
        size="small"
        severity="secondary"
        variant="outlined"
        @click="showCashEntry = true"
      />
      <Button
        v-if="canCloseShift"
        label="Tutup Kasir"
        icon="pi pi-lock"
        size="small"
        severity="danger"
        variant="outlined"
        @click="startClose"
      />
    </div>

    <CashEntryDialog
      v-model:visible="showCashEntry"
      :submit="(data) => addCashEntry(currentShift.id, data)"
      @saved="reload"
    />
    <CashDialog
      v-model:visible="showClose"
      mode="close"
      :unpaid-count="unpaidCount"
      :submit="onClose"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useShift } from '@/modules/shift/composables/useShift.ts';
import { isHasPermission } from '@/helpers/auth.ts';
import { UPDATE } from '@/modules/shift/services/rbac.ts';
import { addCashEntry, closeShift, getUnpaidCount } from '@/modules/shift/services/api.ts';
import { formatCash } from '@/modules/shift/services/cash.ts';
import CashEntryDialog from '@/modules/shift/components/CashEntryDialog.vue';
import CashDialog from '@/modules/shift/components/CashDialog.vue';
import { formatTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';

withDefaults(
  defineProps<{
    showStatus?: boolean;
  }>(),
  {
    showStatus: true,
  },
);

const { currentShift, fetchShift, isShiftUserCanManage, canCloseShift } = useShift();

const canUpdate = computed(() => isHasPermission(UPDATE));
const showCashEntry = ref(false);
const showClose = ref(false);
const unpaidCount = ref<number | null>(null);
const startClose = async () => {
  unpaidCount.value = await getUnpaidCount(currentShift.outlet_id);
  showClose.value = true;
};

const reload = () => fetchShift({ shiftId: currentShift.id });

// Errors propagate to CashDialog, which shows them and keeps the form open.
// After closing, the page falls back to the OpenShift screen via currentShift.status.
const onClose = async (closingCash: number) => {
  const shiftId = currentShift.id;
  const response = await closeShift(shiftId, { closing_cash: closingCash });
  await fetchShift({ shiftId });
  showToast({ type: 'success', title: 'Sukses', message: 'Kasir berhasil ditutup' });
  return response?.data?.data;
};

defineExpose({ reload });
</script>
