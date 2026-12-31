<template>
  <UiLoading
    v-if="canTransact && loadedOutletId !== outlet?.id"
    message="Memuat kasir..."
  />

  <!-- Drawer closed, status unknown, or a role that manages the drawer but does not sell -->
  <CashierSessionPanel
    v-else-if="!canTransact || !canSell"
    :outlet-id="outlet?.id"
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
      <!-- Unified header: title + compact drawer status pill & quick actions -->
      <CashierSessionBar />

      <!-- Products Tab -->
      <CashierProduct />
    </div>

    <!-- POS Cart -->
    <CashierCart
      :outlet-id="outlet?.id"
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
import { computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { useCashierStore } from '@/modules/cashier/stores';
import CashierSessionBar from '@/modules/cashier/components/SessionBar.vue';
import CashierCart from '@/modules/cashier/components/Cart.vue';
import CashierProduct from '@/modules/cashier/components/Product.vue';
import CashierSessionPanel from '@/modules/cashier/components/SessionPanel.vue';
import { CREATE } from '@/modules/cashier/services/rbac.ts';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const outlet = getOutlet();
const canTransact = isHasPermission(CREATE);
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

const { loadedOutletId, canSell, load, refresh } = useCashSession();

const onCheckoutSuccess = () => {
  posStore.clearCart();
  refresh();
};

onMounted(() => {
  // The panel loads the status itself.
  if (!canTransact) return;
  posStore.hydrate();
  load(outlet.id);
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
  @apply relative flex-1 min-w-0 space-y-4;
}

.pos__cart {
  @apply sticky right-0 self-start;
  top: 80px;
  height: calc(100dvh - 104px);
}
</style>
