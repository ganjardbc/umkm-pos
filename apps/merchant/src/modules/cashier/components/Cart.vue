<template>
  <div
    class="pos-cart pos-cart--animation"
    :class="{
      'pos-cart--mobile': !isWeb,
      'pos-cart--desktop': isWeb,
      'pos-cart--open': showCartMobile
    }"
  >
    <div
      class="pos-cart__header"
      :class="{
        'pos-cart__header--mobile': !isWeb,
      }"
    >
      <h1 class="text-lg font-semibold">
        Keranjang ({{ posStore.cartItemCount }})
      </h1>
      <div class="flex gap-4">
        <Button
          severity="danger"
          variant="outlined"
          icon="pi pi-trash"
          label="Kosongkan"
          size="small"
          :disabled="posStore.cartItems.length === 0 || posStore.hasPendingCheckout"
          @click="onClearCart"
        />
        <Button
          v-if="!isWeb"
          severity="secondary"
          variant="outlined"
          size="medium"
          icon="pi pi-times"
          @click="openCloseCart"
        />
      </div>
    </div>

    <Divider class="m-0!" />

    <div class="pos-cart__section pos-cart__section-item">
      <div
        v-if="targetTransactionId"
        class="mb-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200 flex items-center justify-between gap-2"
      >
        <div class="flex items-center gap-2 min-w-0">
          <i class="pi pi-info-circle shrink-0" />
          <span class="font-medium truncate">
            Menambah item ke pesanan <b>{{ targetOrderLabel || targetTransactionId }}</b>
          </span>
        </div>
        <Button
          label="Batalkan"
          size="small"
          severity="secondary"
          variant="text"
          class="shrink-0 px-2! py-1! text-xs!"
          @click="emit('cancel-add-items')"
        />
      </div>

      <div
        v-if="posStore.hasPendingCheckout"
        class="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 space-y-2"
      >
        <p class="font-semibold">Transaksi belum terkonfirmasi</p>
        <p>Koneksi sempat terputus. Kirim ulang agar transaksi tidak tercatat dua kali.</p>
        <div class="flex gap-2">
          <Button
            label="Kirim Ulang"
            size="small"
            severity="warn"
            :loading="isCheckingOut || isCreatingOrder"
            @click="retryPendingCheckout"
          />
          <Button
            label="Ubah Keranjang"
            size="small"
            severity="secondary"
            variant="outlined"
            :disabled="isCheckingOut || isCreatingOrder"
            @click="posStore.clearPendingCheckout()"
          />
        </div>
      </div>

      <UiEmptyState
        v-if="posStore.cartItems.length === 0"
        icon="pi pi-shopping-cart"
        title="Keranjang masih kosong"
        description="Pilih produk untuk mulai transaksi."
        class="py-10!"
      />
      
      <div
        v-else
        class="space-y-3"
      >
        <UiCard
          v-for="item in posStore.cartItems"
          :key="item.key"
          class="dark:bg-dark!"
        >
          <div class="space-y-4">
            <div class="flex gap-3">
              <div
                v-if="item.thumbnail"
                class="w-16 h-16 bg-dark rounded-lg flex items-center justify-center shrink-0"
              >
                <img
                  v-if="item.thumbnail"
                  :src="item.thumbnail"
                  :alt="item.name"
                  class="w-full h-full object-cover rounded-lg"
                >
                <i
                  v-else
                  class="pi pi-image text-2xl text-gray-400"
                />
              </div>
              
              <div class="flex-1 min-w-0">
                <div class="font-semibold truncate">
                  {{ item.name }}
                </div>
                <div class="text-sm text-gray-400">
                  {{ item.category }}
                </div>
                <ul
                  v-if="item.options?.length"
                  class="text-xs text-gray-500 mt-1"
                >
                  <li
                    v-for="option in item.options"
                    :key="option.option_id"
                  >
                    {{ option.group_name }}: {{ option.name }}<template v-if="option.price_delta > 0"> (+{{ getCurrency(option.price_delta) }})</template>
                  </li>
                </ul>
                <div class="text-sm font-semibold text-primary dark:text-primary-400 mt-1">
                  {{ getCurrency(item.price) }}
                </div>
              </div>
              
              <div class="flex flex-col items-end justify-between">
                <Button
                  icon="pi pi-trash"
                  severity="danger"
                  text
                  rounded
                  size="small"
                  :disabled="posStore.hasPendingCheckout"
                  @click="removeItem(item.key)"
                />
                
                <div class="flex items-center gap-2">
                  <Button
                    icon="pi pi-minus"
                    size="small"
                    rounded
                    outlined
                    :disabled="posStore.hasPendingCheckout"
                    @click="decrementQuantity(item.key)"
                  />
                  <span class="w-8 text-center font-semibold">
                    {{ item.quantity }}
                  </span>
                  <Button
                    icon="pi pi-plus"
                    size="small"
                    rounded
                    outlined
                    :disabled="posStore.hasPendingCheckout || posStore.productQtyInCart(item.id) >= item.stock_qty"
                    @click="incrementQuantity(item.key)"
                  />
                </div>
              </div>
            </div>
            
            <Divider />
            
            <div class="flex items-center justify-between text-sm">
              <span class="text-gray-800 dark:text-gray-400">Subtotal</span>
              <span class="font-semibold">
                {{ getCurrency(Number(item.price) * item.quantity) }}
              </span>
            </div>

            <div v-if="openNoteKeys[item.key]" class="space-y-2">
              <Textarea
                v-model="item.customer_note"
                class="w-full"
                rows="2"
                placeholder="Catatan untuk item ini..."
                :disabled="posStore.hasPendingCheckout"
                @update:model-value="posStore.persistCart()"
              />
              <div class="flex justify-end">
                <Button
                  label="Selesai"
                  size="small"
                  severity="secondary"
                  variant="text"
                  class="py-1! text-xs!"
                  @click="toggleNote(item.key)"
                />
              </div>
            </div>
            <button
              v-else
              type="button"
              class="w-full flex items-center justify-between gap-2 text-left text-xs text-gray-500 hover:text-primary dark:text-gray-400 dark:hover:text-primary-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="posStore.hasPendingCheckout"
              @click="toggleNote(item.key)"
            >
              <span v-if="item.customer_note?.trim()" class="truncate italic text-gray-700 dark:text-gray-300">
                Catatan: {{ item.customer_note }}
              </span>
              <span v-else class="flex items-center gap-1.5">
                <i class="pi pi-plus text-[10px]!" />
                Tambah catatan
              </span>
              <i class="pi pi-pencil text-[10px]! shrink-0" />
            </button>
          </div>
        </UiCard>

        <Divider />

        <!-- Retail outlets without tables never see this field. -->
        <UiFormGroup
          v-if="isLoadingTables || tableOptions.length > 0"
          label="Meja"
          variant="vertical"
        >
          <div class="flex gap-2">
            <Dropdown
              v-model="transactionForm.table_id"
              :options="tableOptions"
              option-label="label"
              option-value="id"
              placeholder="Pilih meja"
              class="w-full"
              :loading="isLoadingTables"
              :disabled="!transactionForm.outlet_id"
              show-clear
            />
            <Button
              v-if="transactionForm.table_id"
              severity="secondary"
              variant="outlined"
              icon="pi pi-times"
              aria-label="Hapus meja"
              @click="transactionForm.table_id = ''"
            />
          </div>
        </UiFormGroup>
      </div>
    </div>

    <Divider class="m-0!" />

    <div
      v-if="isUserInShift"
      class="post-cart__footer"
      :class="{
        'post-cart__footer--mobile': isMobile,
      }"
    >
      <div class="pos-cart__section space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-sm">
            Total ({{ posStore.cartItemCount }})
          </span>
          <span class="text-sm text-primary dark:text-primary-400 font-semibold">
            {{ getCurrency(posStore.cartTotal) }}
          </span>
        </div>
        <div
          v-if="targetTransactionId"
          class="flex gap-2"
        >
          <Button
            label="Tambah ke Pesanan"
            size="medium"
            fluid
            :disabled="posStore.cartItems.length === 0 || isAddingItems"
            @click="onAddItemsToOrder"
          />
        </div>
        <div
          v-else
          class="flex gap-2"
        >
          <Button
            label="Bayar Nanti"
            size="medium"
            severity="secondary"
            variant="outlined"
            class="flex-1"
            :disabled="isCanCheckout || isCreatingOrder"
            @click="onCreateOrder"
          />
          <Button
            label="Lanjut Bayar"
            size="medium"
            class="flex-[1.35]"
            :disabled="isCanCheckout"
            @click="openPaymentModal"
          />
        </div>
      </div>
    </div>
  </div>

  <!-- Mobile Cart Trigger -->
  <div
    class="pos-cart__trigger pos-cart__trigger--sticky"
    :class="{
      // 'pos-cart__trigger--mobile': isMobile,
      // 'pos-cart__trigger--desktop': !isMobile,
      'pos-cart__trigger--open': !isWeb,
    }"
  >
    <UiCard class="pos-cart__trigger-content pos-cart__trigger-content--dark">
      <div class="flex justify-between items-center">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-primary-50 dark:bg-primary-900 flex flex-col justify-center items-center rounded-full">
            <i class="pi pi-shopping-cart text-primary-500 dark:text-primary-400" />
          </div>
          <div class="flex-1 space-y-1">
            <div class="text-sm text-gray-400">
              Keranjang Outlet
            </div>
            <div class="flex items-center">
              <span class="text-base font-bold">
                {{ posStore.cartItemCount || 0 }} Item
              </span>
              <Divider layout="vertical" />
              <span
                class="text-base font-bold"
                :class="{
                  'text-primary dark:text-primary-400': posStore.cartTotal,
                }"
              >
                {{ getCurrency(posStore.cartTotal) }}
              </span>
            </div>
          </div>
        </div>

        <Button
          severity="secondary"
          variant="outlined"
          size="medium"
          icon="pi pi-arrow-right"
          @click="openCloseCart"
        />
      </div>
    </UiCard>
  </div>

  <PaymentModal
    v-model:visibility="showPaymentModal"
    v-model:payment-method="transactionForm.payment_method"
    v-model:is-offline="transactionForm.is_offline"
    v-model:cash-amount="cashPaidAmount"
    v-model:discount-type="discountType"
    v-model:discount-value="discountValue"
    v-model:customer="customer"
    :total-amount="posStore.cartTotal"
    :allow-discount="isCanDiscount"
    :allow-customer="isCanReadCustomer"
    :can-create-customer="isCanCreateCustomer"
    @confirm="onCheckout"
  />

  <ReceiptModal
    v-if="isCanPrint"
    v-model:visibility="showReceiptModal"
    :selected="receiptData"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useCashierStore } from '@/modules/cashier/stores';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import { useGlobalLoading } from '@umkm-pos/ui/composables/useGlobalLoading.ts';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { getOutletTables, postTransaction, patchTransactionItems } from '@/modules/transaction/services/api.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { useShift } from '@/modules/shift/composables/useShift.ts';
import PaymentModal from '@/modules/transaction/components/PaymentModal.vue';
import ReceiptModal from '@/modules/transaction/components/ReceiptModal.vue';
import type { ReceiptData } from '@/modules/transaction/utils/receiptGenerator.ts';
import { PRINT, DISCOUNT } from '@/modules/transaction/services/rbac.ts';
import { READ as CUSTOMER_READ, CREATE as CUSTOMER_CREATE } from '@/modules/customers/services/rbac.ts';
import { calcDiscountAmount, type DiscountType } from '@/modules/transaction/utils/discount.ts';
import { getPersonalInformation, isHasPermission } from '@/helpers/auth.ts';
import {
  buildCheckoutPayload,
  isCheckoutRejected,
  resolveCheckoutPayload,
  uuid,
} from '@/modules/cashier/helpers/cart';

const getDeviceId = (): string => {
  try {
    let id = localStorage.getItem('APP_DEVICE_ID');
    if (!id) {
      id = uuid();
      localStorage.setItem('APP_DEVICE_ID', id);
    }
    return id;
  } catch {
    return uuid();
  }
};

const { shiftRequired } = useShift();

// Receipt shown right after a successful payment
const isCanPrint = computed(() => isHasPermission(PRINT));
const isCanDiscount = computed(() => isHasPermission(DISCOUNT));
const isCanReadCustomer = computed(() => isHasPermission(CUSTOMER_READ));
const isCanCreateCustomer = computed(() => isHasPermission(CUSTOMER_CREATE));
const customer = ref<any | null>(null);
const showReceiptModal = ref(false);
const receiptData = ref({} as ReceiptData);

const props = defineProps({
  isUserInShift: {
    type: Boolean,
    default: false,
  },
  shiftId: {
    type: String,
    default: ''
  },
  outletId: {
    type: String,
    default: ''
  },
  targetTransactionId: {
    type: String,
    default: ''
  },
  targetOrderLabel: {
    type: String,
    default: ''
  },
});

const emit = defineEmits(['checkout-success', 'add-items-success', 'cancel-add-items']);

const openNoteKeys = ref<Record<string, boolean>>({});
const toggleNote = (key: string) => {
  openNoteKeys.value[key] = !openNoteKeys.value[key];
};

const { show, hide } = useGlobalLoading();
const posStore = useCashierStore();
const isCheckingOut = ref(false);
const isCreatingOrder = ref(false);
const isAddingItems = ref(false);

const transactionForm = ref({
  outlet_id: '',
  shift_id: '',
  table_id: '',
  payment_method: 'cash',
  is_offline: true,
  device_id: getDeviceId(),
});

const tableOptions = ref<any[]>([]);
const isLoadingTables = ref(false);
const cashPaidAmount = ref<number>(0);
const showPaymentModal = ref(false);
const isCashPayment = computed(() => transactionForm.value.payment_method === 'cash');
// Discount is only offered (and sent) to roles holding transaction.discount; the API enforces it too.
const discountType = ref<DiscountType | ''>('');
const discountValue = ref<number | null>(null);
const discountAmount = computed(() =>
  isCanDiscount.value ? calcDiscountAmount(posStore.cartTotal, discountType.value, discountValue.value) : 0,
);
const payableTotal = computed(() => posStore.cartTotal - discountAmount.value);
const hasInsufficientCash = computed(() => isCashPayment.value && cashPaidAmount.value < payableTotal.value);
const cashChangeAmount = computed(() =>
  isCashPayment.value ? Math.max(0, cashPaidAmount.value - payableTotal.value) : 0,
);

const fetchTables = async (outletId: string) => {
  if (!outletId) {
    tableOptions.value = [];
    transactionForm.value.table_id = '';
    return;
  }

  try {
    isLoadingTables.value = true;
    const response = await getOutletTables(outletId);
    tableOptions.value = (response?.data?.data || []).map((table: any) => ({
      ...table,
      label: table.code ? `${table.name} (${table.code})` : table.name,
    }));

    if (
      transactionForm.value.table_id &&
      !tableOptions.value.some((table) => table.id === transactionForm.value.table_id)
    ) {
      transactionForm.value.table_id = '';
    }
  } catch (error) {
    console.error('Failed to fetch outlet tables:', error);
    tableOptions.value = [];
  } finally {
    isLoadingTables.value = false;
  }
};

// Cart Items
const removeItem = (productId: string) => {
  posStore.removeFromCart(productId);
};

const incrementQuantity = (productId: string) => {
  posStore.incrementQuantity(productId);
};

const decrementQuantity = (productId: string) => {
  posStore.decrementQuantity(productId);
};

const onClearCart = () => {
  showConfirm({
    header: 'Kosongkan Keranjang',
    message: 'Apakah Anda yakin ingin mengosongkan keranjang?',
    rejectLabel: 'Batal',
    acceptLabel: 'Kosongkan',
    type: 'warn',
    accept: () => {
      posStore.clearCart();
      showToast({
        type: 'success',
        title: 'Keranjang Dikosongkan',
        message: 'Semua item telah dihapus dari keranjang',
      });
    },
  });
};

// Checkout Process
const isCanCheckout = computed(() => {
  return (
    posStore.cartItems.length === 0 ||
    isCheckingOut.value ||
    (shiftRequired.value && !transactionForm.value.shift_id) ||
    !transactionForm.value.outlet_id ||
    !transactionForm.value.payment_method
  );
});

const openPaymentModal = () => {
  if (isCanCheckout.value) return;
  showPaymentModal.value = true;
};

const onCheckout = async () => {
  if (isCheckingOut.value) return;

  // Validate form when building a fresh checkout; a pending retry resends the stored payload.
  if (!posStore.pendingCheckout) {
    if (!transactionForm.value.outlet_id) {
      showToast({
        type: 'error',
        title: 'Validasi Gagal',
        message: 'Silakan pilih outlet terlebih dahulu',
      });
      return;
    }

    if (shiftRequired.value && !transactionForm.value.shift_id) {
      showToast({
        type: 'error',
        title: 'Validasi Gagal',
        message: 'Silakan buka kasir terlebih dahulu',
      });
      return;
    }

    if (!transactionForm.value.payment_method) {
      showToast({
        type: 'error',
        title: 'Validasi Gagal',
        message: 'Silakan pilih metode pembayaran',
      });
      return;
    }

    if (hasInsufficientCash.value) {
      showToast({
        type: 'error',
        title: 'Validasi Gagal',
        message: 'Jumlah uang tunai yang diterima kurang dari total pembayaran',
      });
      return;
    }
  }

  try {
    isCheckingOut.value = true;
    show();

    const payload = resolveCheckoutPayload(posStore.pendingCheckout, () =>
      buildCheckoutPayload({
        outletId: transactionForm.value.outlet_id,
        shiftId: transactionForm.value.shift_id || undefined,
        paymentMethod: transactionForm.value.payment_method,
        isOffline: transactionForm.value.is_offline,
        deviceId: transactionForm.value.device_id,
        clientRef: uuid(),
        tableId: transactionForm.value.table_id || undefined,
        customerId: customer.value?.id,
        cashReceived: isCashPayment.value ? cashPaidAmount.value : undefined,
        changeAmount: isCashPayment.value ? cashChangeAmount.value : undefined,
        discountType: discountType.value || undefined,
        discountValue: discountValue.value,
        discountAmount: discountAmount.value,
        items: posStore.cartItems,
      }),
    );

    posStore.setPendingCheckout(payload);

    const response = await postTransaction(payload);

    if (response.data) {
      showToast({
        type: 'success',
        title: 'Transaksi Berhasil',
        message: 'Transaksi telah berhasil diproses',
      });

      if (isCanPrint.value && response.data.data) {
        // The create response has no outlet/user relations; fill them from the session.
        const { outlet, user } = getPersonalInformation();
        receiptData.value = {
          ...response.data.data,
          outlets: { name: outlet?.name, location: outlet?.location },
          users: { name: user?.name },
        };
        showReceiptModal.value = true;
      }

      posStore.completeCheckout();
      openCloseCart();
      showPaymentModal.value = false;

      // Emit event to parent to handle form clearing
      emit('checkout-success');
      cashPaidAmount.value = 0;
      discountType.value = '';
      discountValue.value = null;
      customer.value = null;
    }
  } catch (error: any) {
    console.error('Checkout error:', error);
    const rejected = isCheckoutRejected(error?.response?.status);
    if (rejected) {
      posStore.clearPendingCheckout();
    }
    showToast({
      type: 'error',
      title: 'Transaksi Gagal',
      message: rejected
        ? error.response?.data?.message || 'Gagal memproses transaksi'
        : 'Koneksi terputus atau server bermasalah. Tekan bayar lagi untuk mengirim ulang tanpa dobel transaksi.',
    });
  } finally {
    isCheckingOut.value = false;
    hide();
  }
};

const onCreateOrder = () => {
  if (isCanCheckout.value || isCreatingOrder.value) return;

  showConfirm({
    header: 'Bayar Nanti',
    message: 'Pesanan akan dibuat tanpa pembayaran dan bisa dibayar nanti.',
    rejectLabel: 'Batal',
    acceptLabel: 'Ya, Bayar Nanti',
    type: 'info',
    accept: () => {
      submitCreateOrder();
    },
  });
};

const submitCreateOrder = async () => {
  try {
    isCreatingOrder.value = true;
    show();

    const payload = resolveCheckoutPayload(posStore.pendingCheckout, () =>
      buildCheckoutPayload({
        outletId: transactionForm.value.outlet_id,
        shiftId: transactionForm.value.shift_id || undefined,
        paymentMethod: 'pending',
        isOffline: transactionForm.value.is_offline,
        deviceId: transactionForm.value.device_id,
        clientRef: uuid(),
        tableId: transactionForm.value.table_id || undefined,
        customerId: customer.value?.id,
        items: posStore.cartItems,
      }),
    );

    posStore.setPendingCheckout(payload);

    const response = await postTransaction(payload);

    if (response.data) {
      showToast({
        type: 'success',
        title: 'Pesanan Dibuat',
        message: 'Pesanan berhasil dibuat, menunggu pembayaran',
      });

      posStore.completeCheckout();
      openCloseCart();

      emit('checkout-success');
    }
  } catch (error: any) {
    console.error('Create order error:', error);
    const rejected = isCheckoutRejected(error?.response?.status);
    if (rejected) {
      posStore.clearPendingCheckout();
    }
    showToast({
      type: 'error',
      title: 'Gagal Membuat Pesanan',
      message: rejected
        ? error.response?.data?.message || 'Gagal membuat pesanan'
        : 'Koneksi terputus atau server bermasalah. Kirim ulang agar pesanan tidak tercatat dua kali.',
    });
  } finally {
    isCreatingOrder.value = false;
    hide();
  }
};

const retryPendingCheckout = () => {
  if (!posStore.pendingCheckout) return;
  if (posStore.pendingCheckout.pay_now === false) {
    submitCreateOrder();
  } else {
    onCheckout();
  }
};

const onAddItemsToOrder = async () => {
  if (posStore.cartItems.length === 0 || isAddingItems.value) return;

  try {
    isAddingItems.value = true;
    show();

    const payload = {
      items: posStore.cartItems.map(item => ({
        product_id: item.id,
        qty: item.quantity,
        customer_note: item.customer_note || undefined,
        option_ids: item.options?.length ? item.options.map(o => o.option_id) : undefined,
      })),
    };

    const response = await patchTransactionItems(props.targetTransactionId, payload);

    if (response.data) {
      showToast({
        type: 'success',
        title: 'Item Ditambahkan',
        message: 'Item berhasil ditambahkan ke pesanan',
      });

      posStore.clearCart();
      emit('add-items-success');
    }
  } catch (error: any) {
    console.error('Add items error:', error);
    showToast({
      type: 'error',
      title: 'Gagal Menambah Item',
      message: error.response?.data?.message || 'Gagal menambahkan item ke pesanan',
    });
  } finally {
    isAddingItems.value = false;
    hide();
  }
};

// Device type
const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

const isMobile = computed(() => deviceType.value === 'mobile');
const isWeb = computed(() => deviceType.value === 'web');

// Open/Close Cart in Responsive
const showCartMobile = ref(false);

const openCloseCart = () => {
  showCartMobile.value = !showCartMobile.value;
};

watch(() => props.outletId, (newVal: string) => {
  transactionForm.value.outlet_id = newVal;
  fetchTables(newVal);
}, { immediate: true });

watch(() => props.shiftId, (newVal: string) => {
  transactionForm.value.shift_id = newVal;
}, { immediate: true });

watch(() => transactionForm.value.payment_method, (method: string) => {
  if (method !== 'cash') {
    cashPaidAmount.value = 0;
  }
});
</script>
<style>
@import 'tailwindcss';
@import '@umkm-pos/ui/styles/themes.css';

.pos-cart {
  @apply w-full flex flex-col justify-between bg-white dark:bg-dark-secondary;
}

.pos-cart--desktop {
  @apply sticky top-[72px] h-[calc(100vh-90px)] border border-gray-200 dark:border-dark-secondary rounded-lg overflow-hidden;
}

.pos-cart--mobile {
  @apply fixed top-0 h-full -right-full xl:right-0 xl:z-0 bg-white dark:bg-dark-secondary;
  z-index: 100;
}

.pos-cart--animation {
  @apply transition-all duration-300;
}

.pos-cart--open {
  @apply right-0;
}

.pos-cart__header {
  @apply w-full py-3 px-4 flex items-center justify-between;
}

.pos-cart__header--mobile {
  @apply py-3 px-4;
}

.pos-cart__section {
  @apply p-4 rounded-none;
}

.pos-cart__section-item {
  @apply flex-1 overflow-y-auto;
}

.post-cart__footer {
  @apply w-full;
}

.pos-cart__trigger {
  @apply left-0 w-full hidden;
  z-index: 10;
}

.pos-cart__trigger--fixed {
  @apply fixed bottom-0 py-4;
}

.pos-cart__trigger--sticky {
  @apply sticky bottom-4;
}

.pos-cart__trigger--mobile {
  @apply pl-4 pr-4;
}

.pos-cart__trigger--desktop {
  @apply pl-20 pr-4;
}

.pos-cart__trigger--open {
  @apply block;
}

.pos-cart__trigger-content {
  @apply w-full py-2! px-3! shadow-xl!;
}

.pos-cart__trigger-content--dark {
  @apply dark:bg-dark-secondary dark:border-dark-secondary;
}
</style>
