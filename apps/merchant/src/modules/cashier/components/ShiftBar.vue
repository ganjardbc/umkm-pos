<template>
  <div class="space-y-2.5">
    <!-- Top row: title + desktop actions -->
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Kasir
        </h1>

        <div
          v-if="showStatus"
          class="hidden sm:inline-flex items-center gap-2 rounded-full border border-gray-200/90 bg-white px-3 py-1 text-xs shadow-2xs dark:border-white/10 dark:bg-dark-secondary min-w-0 max-w-full"
        >
          <span class="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-gray-50 min-w-0">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span class="truncate max-w-32">{{ currentShift.shift_owner?.name || 'Buka' }}</span>
          </span>
          <span class="text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="text-gray-500 dark:text-gray-400 shrink-0">
            {{ formatTime(currentShift.start_time) }}
          </span>
          <span class="text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="text-gray-500 dark:text-gray-400 shrink-0">
            {{ currentShift.total_transactions || 0 }} trx
          </span>
          <span class="hidden 2xl:inline text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="hidden 2xl:inline text-gray-500 dark:text-gray-400 shrink-0">
            Kas {{ formatCash(currentShift.opening_cash) }}
          </span>
        </div>
      </div>

      <!-- Desktop / Tablet actions -->
      <div
        v-if="showStatus && hasAnyAction"
        class="hidden sm:flex items-center gap-2 shrink-0"
      >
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
    </div>

    <!-- Mobile compact shift card + 2-column fluid actions -->
    <div
      v-if="showStatus"
      class="sm:hidden space-y-2"
    >
      <div class="rounded-xl border border-gray-200/90 bg-white px-3 py-2.5 dark:border-white/10 dark:bg-dark-secondary space-y-1.5">
        <div class="flex items-center justify-between gap-2 min-w-0">
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-gray-50 min-w-0">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span class="truncate">{{ currentShift.shift_owner?.name || 'Kasir Buka' }}</span>
          </span>
          <span class="text-[11px] font-medium text-gray-500 dark:text-gray-400 shrink-0">
            {{ formatTime(currentShift.start_time) }}
          </span>
        </div>

        <div class="flex items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400">
          <span class="inline-flex items-center gap-1">
            <i class="pi pi-shopping-cart text-[10px]!" />
            {{ currentShift.total_transactions || 0 }} trx
          </span>
          <span class="inline-flex items-center gap-1">
            <i class="pi pi-wallet text-[10px]!" />
            Kas {{ formatCash(currentShift.opening_cash) }}
          </span>
        </div>
      </div>

      <div
        v-if="hasAnyAction"
        class="grid gap-2 w-full"
        :class="hasBothActions ? 'grid-cols-2' : 'grid-cols-1'"
      >
        <Button
          v-if="isShiftUserCanManage"
          label="Catat Kas"
          icon="pi pi-wallet"
          size="small"
          severity="secondary"
          variant="outlined"
          fluid
          @click="showCashEntry = true"
        />
        <Button
          v-if="canCloseShift"
          label="Tutup Kasir"
          icon="pi pi-lock"
          size="small"
          severity="danger"
          variant="outlined"
          fluid
          @click="startClose"
        />
      </div>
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
import { useShift } from '@/modules/cash-session/composables/useShift.ts';
import { isHasPermission } from '@/helpers/auth.ts';
import { UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { addCashEntry, closeShift, getUnpaidCount } from '@/modules/cash-session/services/api.ts';
import { formatCash } from '@/modules/cash-session/services/cash.ts';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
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
const hasAnyAction = computed(() => canUpdate.value && (isShiftUserCanManage.value || canCloseShift.value));
const hasBothActions = computed(() => canUpdate.value && isShiftUserCanManage.value && canCloseShift.value);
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
