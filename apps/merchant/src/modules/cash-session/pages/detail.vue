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
          Detail Sesi Kasir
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

    <UiLoading v-if="loading" message="Memuat detail sesi..." />

    <template v-else-if="currentShift?.id">
      <!-- 2-Column Layout -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <!-- Main Column (Left) -->
        <div class="xl:col-span-2 space-y-5 min-w-0">
          <Information :current-shift="currentShift" />

          <CashEntryList :entries="currentShift.cash_entries || []" />
        </div>

        <!-- Sticky Cash Summary Column (Right) -->
        <div class="xl:col-span-1 xl:sticky xl:top-[80px] min-w-0">
          <ShiftCashSummary :shift="currentShift" />
        </div>
      </div>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :outlet-id="currentShift.outlet_id"
        :submit="(data) => addWalletEntry(currentShift.wallet.id, data)"
        @saved="fetchDetailShift"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/cash-session/components/CashEntryList.vue';
import Information from '@/modules/cash-session/components/Information.vue';
import ShiftCashSummary from '@/modules/cash-session/components/ShiftCashSummary.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { addWalletEntry, getDetailCashSession } from '@/modules/cash-session/services/api';

const route = useRoute();
const router = useRouter();
const shiftID = computed(() => route.params.id as string);

// Fetch Detail Sesi Kasir
const loading = ref(true);
const currentShift = ref<any>();

const fetchDetailShift = async () => {
  loading.value = true;
  try {
    const response = await getDetailCashSession(shiftID.value);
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

// Record cash: only into a drawer whose session is still open (the API stays the final guard).
const showCashEntry = ref(false);
const canRecordCash = computed(
  () => currentShift.value?.status === 'open' && isHasPermission('cash_session.update'),
);

const onBack = () => {
  router.back();
};

onMounted(fetchDetailShift);
</script>
