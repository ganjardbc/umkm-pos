<template>
  <div
    class="transaction-create"
    :class="{
      'transaction-create--mobile': !isWeb,
      'transaction-create--desktop': isWeb,
    }"
  >
    <!-- POS Product -->
    <div class="transaction-create__content">
      <div class="flex gap-4 items-center">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          @click="onBack"
        />
        <h1 class="text-lg font-semibold">
          Buat Transaksi
        </h1>
      </div>

      <DrawerSelect class="w-full sm:w-64" />

      <!-- Cashier closed warning -->
      <CashierClosedNotice />

      <!-- Products Tab -->
      <CashierProduct />
    </div>

    <!-- POS Cart -->
    <CashierCart
      :outlet-id="outlet?.id"
      class="transaction-create__cart"
      @checkout-success="clearForm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { getOutlet } from '@/helpers/auth.ts';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { useCashierStore } from '@/modules/cashier/stores';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashierClosedNotice from '@/modules/transaction/components/CashierClosedNotice.vue';
import CashierCart from '@/modules/cashier/components/Cart.vue';
import CashierProduct from '@/modules/cashier/components/Product.vue';

const router = useRouter();
const outlet = getOutlet();
const posStore = useCashierStore();

// Device type
const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

const isWeb = computed(() => deviceType.value === 'web');

const { load } = useCashSession();

// Task 26: Clear form - reset all state to defaults
const clearForm = () => {
  posStore.clearCart();
};

const onBack = () => {
  router.back();
};

onMounted(() => {
  load(outlet.id);
});
</script>

<style scoped>
@import "tailwindcss";
@import "@umkm-pos/ui/styles/themes.css";

.transaction-create {
  @apply w-full h-full grid gap-4;
}

.transaction-create--mobile {
  @apply grid-cols-1;
  /* @apply grid-cols-1 pb-20; */
}

.transaction-create--desktop {
  @apply grid-cols-[1fr_minmax(0,380px)];
}

.transaction-create__content {
  @apply relative flex-1 space-y-4;
}

.transaction-create__cart {
  @apply sticky right-0 self-start;
  top: 80px;
  height: calc(100dvh - 104px);
}
</style>
