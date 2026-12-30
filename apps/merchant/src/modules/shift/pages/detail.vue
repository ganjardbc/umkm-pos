<template>
  <div class="w-full space-y-4">
    <div class="flex gap-3 items-center">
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
    </div>

    <UiLoading v-if="loading" message="Memuat detail shift..." />

    <template v-else-if="currentShift?.id">
      <!-- Shift Information -->
      <Information :current-shift="currentShift" />

      <CashEntryList :entries="currentShift.cash_entries || []">
        <template #action>
          <Button
            v-if="canRecordCash"
            label="Catat Kas"
            icon="pi pi-plus"
            size="small"
            @click="showCashEntry = true"
          />
        </template>
      </CashEntryList>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :submit="(data) => addCashEntry(shiftID, data)"
        @saved="fetchDetailShift"
      />

      <!-- Metrics Tab -->
      <MetricsDisplay
        :shift-id="currentShift?.id"
        :participants="participants"
        :show-removed-status="false"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import MetricsDisplay from '@/modules/shift/components/MetricsDisplay.vue';
import CashEntryDialog from '@/modules/shift/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/shift/components/CashEntryList.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import Information from '@/modules/shift/components/Information.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { addCashEntry, getDetailShift, getOutletShiftSetting, getShiftParticipants } from '@/modules/shift/services/api';
import { useRoute, useRouter } from 'vue-router';
import { ref, computed, onMounted } from 'vue';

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

// Record cash: open shift + shift.update + outlet setting not off (API stays the final guard).
const showCashEntry = ref(false);
const shiftRequired = ref(true);
const canRecordCash = computed(
  () => currentShift.value?.status === 'open' && isHasPermission('shift.update') && shiftRequired.value,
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

// Methods
const onBack = () => {
  router.back();
};

onMounted(async () => {
  await fetchDetailShift();
  if (currentShift.value?.outlet_id) await fetchShiftSetting(currentShift.value.outlet_id);
  await fetchParticipantShift();
});
</script>

<style scoped></style>
