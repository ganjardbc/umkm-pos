<template>
  <div class="w-full space-y-5">
    <!-- Top Bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="onBack"
        />
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Detail Shift
        </h1>
        <Tag
          v-if="currentShift?.id"
          :value="currentShift.status === 'open' ? 'Buka' : 'Tutup'"
          :severity="currentShift.status === 'open' ? 'success' : 'secondary'"
        />
        <span
          v-if="currentShift?.closed_by_system"
          class="rounded-full bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
        >
          Otomatis
        </span>
      </div>

      <Button
        v-if="canRecordCash"
        label="Catat Kas"
        icon="pi pi-plus"
        size="small"
        @click="showCashEntry = true"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat detail shift..." />

    <template v-else-if="currentShift?.id">
      <!-- 2-Column Layout -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <!-- Main Column (Left) -->
        <div class="xl:col-span-2 space-y-5 min-w-0">
          <Information :current-shift="currentShift" />

          <CashEntryList :entries="currentShift.cash_entries || []" />

          <MetricsDisplay
            :shift-id="currentShift?.id"
            :participants="participants"
            :show-removed-status="false"
          />
        </div>

        <!-- Sticky Cash Summary Column (Right) -->
        <div class="xl:col-span-1 xl:sticky xl:top-[80px] min-w-0">
          <ShiftCashSummary :shift="currentShift" />
        </div>
      </div>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :submit="(data) => addCashEntry(shiftID, data)"
        @saved="fetchDetailShift"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MetricsDisplay from '@/modules/cash-session/components/MetricsDisplay.vue';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/cash-session/components/CashEntryList.vue';
import Information from '@/modules/cash-session/components/Information.vue';
import ShiftCashSummary from '@/modules/cash-session/components/ShiftCashSummary.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { addCashEntry, getDetailShift, getOutletShiftSetting, getShiftParticipants } from '@/modules/cash-session/services/api';

const route = useRoute();
const router = useRouter();
const shiftID = computed(() => route.params.id as string);

// Fetch Detail Shift
const loading = ref(true);
const currentShift = ref<any>();

const fetchDetailShift = async () => {
  loading.value = true;
  try {
    const response = await getDetailShift(shiftID.value);
    const { data, success } = response?.data || {};
    if (success) {
      currentShift.value = data;
    }
  } catch (error) {
    console.error('Failed to fetch shift:', error);
  } finally {
    loading.value = false;
  }
};

// Record cash: open shift + cash_session.update + outlet setting not off (API stays the final guard).
const showCashEntry = ref(false);
const shiftRequired = ref(true);
const canRecordCash = computed(
  () => currentShift.value?.status === 'open' && isHasPermission('cash_session.update') && shiftRequired.value,
);

const fetchShiftSetting = async (outletId: string) => {
  try {
    const response = await getOutletShiftSetting(outletId);
    shiftRequired.value = response?.data?.data?.shift_required !== false;
  } catch {
    shiftRequired.value = true;
  }
};

// Fetch Participant Shift
const participants = ref<any[]>([]);

const fetchParticipantShift = async () => {
  try {
    const response = await getShiftParticipants(shiftID.value);
    const { data, success } = response?.data || {};
    if (success) {
      participants.value = data.data || [];
    }
  } catch (error) {
    console.error('Failed to fetch shift:', error);
  }
};

const onBack = () => {
  router.back();
};

onMounted(async () => {
  await fetchDetailShift();
  if (currentShift.value?.outlet_id) await fetchShiftSetting(currentShift.value.outlet_id);
  await fetchParticipantShift();
});
</script>
