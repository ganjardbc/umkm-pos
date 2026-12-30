<template>
  <UiLoading
    v-if="!isShiftLoaded || !isSettingLoaded"
    message="Memuat kasir..."
  />

  <!-- Shift failed to load: don't show the open-shift screen as if no shift exists -->
  <div
    v-else-if="shiftLoadError"
    class="flex flex-col items-center gap-3 py-12"
  >
    <span>Data kasir gagal dimuat. Periksa koneksi lalu coba lagi.</span>
    <Button
      label="Coba Lagi"
      icon="pi pi-refresh"
      @click="retryFetchShift"
    />
  </div>

  <!-- Locked Screen: shift not open, or held by someone else -->
  <OpenShift
    v-else-if="shiftRequired && (!isShiftOpen || !isShiftUserCanManage)"
    :mode="isShiftOpen ? 'taken' : 'open'"
    :shift-owner-name="currentShift?.shift_owner?.name || ''"
    :shift-start-time="currentShift?.start_time || ''"
    @shift-opened="fetchOutletShift"
    @reload="retryFetchShift"
  />

  <div
    v-else
    class="pos"
    :class="{
      'pos--mobile': !isWeb,
      'pos--desktop': isWeb,
    }"
  >
    <!-- POS Product -->
    <div class="pos__content">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Kasir
      </h1>

      <!-- Status bar: only when the outlet requires opening the cashier -->
      <CashierShiftBar v-if="shiftRequired && isShiftOpen" />

      <!-- Products Tab -->
      <CashierProduct
        :is-user-in-shift="!shiftRequired || isShiftUserCanManage"
      />
    </div>

    <!-- POS Cart -->
    <CashierCart
      :is-user-in-shift="!shiftRequired || isShiftUserCanManage"
      :shift-id="isShiftOpen ? currentShift?.id : ''"
      :outlet-id="outlet?.id || currentShift?.outlet_id"
      :target-transaction-id="targetTransactionId"
      :target-order-label="targetOrderLabel"
      class="pos__cart"
      @checkout-success="onCheckoutSuccess"
      @add-items-success="onAddItemsSuccess"
      @cancel-add-items="onCancelAddItems"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { getOutlet } from '@/helpers/auth.ts';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useShift } from '@/modules/shift/composables/useShift.ts';
import { getOutletShift } from '@/modules/shift/services/api.ts';
import { useCashierStore } from '@/modules/cashier/stores';
import CashierShiftBar from '@/modules/cashier/components/ShiftBar.vue';
import CashierCart from '@/modules/cashier/components/Cart.vue';
import CashierProduct from '@/modules/cashier/components/Product.vue';
import OpenShift from '@/modules/cashier/components/OpenShift.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const outlet = getOutlet();
const posStore = useCashierStore();
const route = useRoute();
const router = useRouter();

const targetTransactionId = computed(() => (route.query.add_to as string) || '');
const targetOrderLabel = computed(() => {
  const code = (route.query.order_code as string) || '';
  if (code) return code;
  return targetTransactionId.value ? `#${targetTransactionId.value.slice(0, 8)}` : '';
});

const onAddItemsSuccess = () => {
  router.push(`/transaction/detail/${targetTransactionId.value}`);
};

const onCancelAddItems = () => {
  router.replace({ path: '/cashier' });
};

// Device type
const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

const isWeb = computed(() => deviceType.value === 'web');

// Computed for Shift
const {
  isShiftUserCanManage,
  shiftRequired,
  fetchShiftSetting,
  currentShift,
  fetchShift,
  fetchShiftParticipants,
} = useShift();

const isShiftLoaded = ref(false);
const isSettingLoaded = ref(false);
const isShiftOpen = computed(() => currentShift.status === 'open');

// Task 26: Clear form - reset all state to defaults
const clearForm = () => {
  posStore.clearCart();
};

// Keep the bar's transaction count current.
const onCheckoutSuccess = () => {
  clearForm();
  if (currentShift.id) fetchShift({ shiftId: currentShift.id }).catch(() => {});
};

const shiftLoadError = ref(false);

const fetchOutletShift = async () => {
  shiftLoadError.value = false;
  try {
    let shiftData: any = {};
    try {
      const response = await getOutletShift(outlet.id);
      shiftData = response?.data?.data || {};
    } catch (error: any) {
      if (error?.response?.status === 404) {
        // Outlet has never had a shift: treat 404 as "no active shift".
        return;
      }
      throw error;
    }
    if (shiftData?.id) {
      await fetchShift({ shiftId: shiftData.id });
      await fetchShiftParticipants({ shiftId: shiftData.id });
    }
  } catch (error) {
    console.error('Failed to fetch outlet shift:', error);
    shiftLoadError.value = true;
  } finally {
    isShiftLoaded.value = true;
  }
};

const retryFetchShift = () => {
  isShiftLoaded.value = false;
  fetchOutletShift();
};

onMounted(() => {
  posStore.hydrate();
  fetchShiftSetting(outlet.id).finally(() => { isSettingLoaded.value = true; });
  fetchOutletShift();
});
</script>

<style scoped>
@import "tailwindcss";
@import "@umkm-pos/ui/styles/themes.css";

.pos {
  @apply w-full h-full grid gap-4;
}

.pos--mobile {
  @apply grid-cols-1;
  /* @apply grid-cols-1 pb-20; */
}

.pos--desktop {
  @apply grid-cols-[1fr_minmax(0,380px)];
}

.pos__content {
  @apply relative flex-1 space-y-4;
}

.pos__cart {
  @apply sticky right-0 self-start;
  top: 80px;
  height: calc(100dvh - 104px);
}
</style>
