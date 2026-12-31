<template>
  <UiCard
    class="pos-cart pos-cart--animation p-0! gap-0!"
    :class="{
      'pos-cart--mobile rounded-none!': !isWeb,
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
      <div class="flex items-center gap-2 min-w-0">
        <h1 class="text-base font-bold text-gray-900 dark:text-gray-50 truncate">
          Keranjang
        </h1>
        <Tag
          v-if="posStore.cartItemCount > 0"
          :value="`${posStore.cartItemCount} item`"
          severity="secondary"
          class="text-xs! shrink-0"
        />
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <Button
          v-if="posStore.cartItems.length > 0"
          severity="danger"
          variant="text"
          icon="pi pi-trash"
          label="Kosongkan"
          size="small"
          :disabled="posStore.hasPendingCheckout"
          @click="onClearCart"
        />
        <Button
          v-if="!isWeb"
          severity="secondary"
          variant="outlined"
          size="small"
          icon="pi pi-times"
          aria-label="Tutup keranjang"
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
        <div
          v-for="item in posStore.cartItems"
          :key="item.key"
          class="rounded-xl border border-gray-200 bg-white p-3.5 space-y-3 dark:border-gray-700 dark:bg-dark"
        >
          <!-- Top: Thumbnail + Product Info + Remove (when qty > 1) -->
          <div class="flex items-start gap-3">
            <UiLazyImage
              :src="item.thumbnail"
              :alt="item.name"
              class="w-12 h-12 rounded-lg shrink-0"
              icon-class="text-base text-gray-300 dark:text-gray-600"
            />

            <div class="flex-1 min-w-0 space-y-0.5">
              <div class="flex items-start justify-between gap-2">
                <div class="text-sm font-bold text-gray-900 dark:text-gray-50 leading-snug line-clamp-2">
                  {{ item.name }}
                </div>
                <button
                  v-if="item.quantity > 1"
                  type="button"
                  aria-label="Hapus item"
                  :disabled="posStore.hasPendingCheckout"
                  class="w-6 h-6 shrink-0 rounded-full bg-gray-100 hover:bg-red-50 hover:text-red-600 dark:bg-gray-800 dark:text-gray-400 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  @click="removeItem(item.key)"
                >
                  <i class="pi pi-times text-[10px]!" />
                </button>
              </div>

              <div v-if="item.category" class="text-xs text-gray-400 truncate">
                {{ item.category }}
              </div>

              <ul
                v-if="item.options?.length"
                class="text-xs text-gray-500 dark:text-gray-400 space-y-0.5 pt-0.5"
              >
                <li
                  v-for="option in item.options"
                  :key="option.option_id"
                  class="truncate"
                >
                  {{ option.group_name }}: {{ option.name }}<template v-if="option.price_delta > 0"> (+{{ getCurrency(option.price_delta) }})</template>
                </li>
              </ul>
            </div>
          </div>

          <!-- Middle: Line Subtotal + Compact Pill Stepper -->
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-sm font-extrabold text-primary dark:text-primary-400">
                {{ getCurrency(Number(item.price) * item.quantity) }}
              </div>
              <div v-if="item.quantity > 1" class="text-[11px] text-gray-400">
                {{ getCurrency(item.price) }} / item
              </div>
              <div
                v-if="posStore.productQtyInCart(item.id) >= item.stock_qty"
                class="text-[11px] font-semibold text-amber-600 dark:text-amber-400"
              >
                Stok maksimal
              </div>
            </div>

            <UiQtyStepper
              :value="item.quantity"
              :disabled="posStore.hasPendingCheckout"
              :disable-increment="posStore.productQtyInCart(item.id) >= item.stock_qty"
              :removes="item.quantity === 1"
              :decrement-label="item.quantity === 1 ? `Hapus ${item.name}` : `Kurangi ${item.name}`"
              :increment-label="`Tambah ${item.name}`"
              @decrement="decrementQuantity(item.key)"
              @increment="incrementQuantity(item.key)"
            />
          </div>

          <!-- Bottom: Collapsible Item Note -->
          <div class="pt-2.5 border-t border-gray-100 dark:border-gray-800">
            <div v-if="openNoteKeys[item.key]" class="space-y-2">
              <Textarea
                v-model="item.customer_note"
                class="w-full text-xs!"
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
              class="w-full flex items-center justify-between gap-2 text-left text-xs text-gray-400 hover:text-primary dark:hover:text-primary-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
        </div>

        <!-- Order Context: Customer & Table (not shown when adding items to existing order) -->
        <div
          v-if="!targetTransactionId && (isCanReadCustomer || isLoadingTables || tableOptions.length > 0)"
          class="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-3"
        >
          <!-- Customer Selection -->
          <UiFormGroup
            v-if="isCanReadCustomer"
            label="Pelanggan"
            is-optional
            variant="vertical"
          >
            <div
              v-if="customer"
              class="flex items-center justify-between gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-dark px-3 py-2"
            >
              <div class="min-w-0">
                <div class="truncate text-sm font-semibold text-gray-900 dark:text-gray-50">
                  {{ customer.name }}
                </div>
                <div class="text-xs text-gray-400">
                  {{ customer.phone || 'Tanpa nomor' }}
                </div>
              </div>
              <Button
                icon="pi pi-times"
                severity="secondary"
                text
                rounded
                size="small"
                aria-label="Lepas pelanggan"
                :disabled="posStore.hasPendingCheckout"
                @click="customer = null"
              />
            </div>
            <div v-else class="flex gap-2">
              <AutoComplete
                v-model="customerQuery"
                :suggestions="customerSuggestions"
                option-label="name"
                placeholder="Cari nama atau nomor"
                class="flex-1 min-w-0"
                fluid
                :disabled="posStore.hasPendingCheckout"
                @complete="searchCustomers"
                @option-select="onPickCustomer"
              >
                <template #option="{ option }">
                  <div class="flex flex-col">
                    <span class="text-sm">{{ option.name }}</span>
                    <span class="text-xs text-gray-400">{{ option.phone || 'Tanpa nomor' }}</span>
                  </div>
                </template>
              </AutoComplete>
              <Button
                v-if="isCanCreateCustomer"
                icon="pi pi-user-plus"
                severity="secondary"
                variant="outlined"
                aria-label="Pelanggan baru"
                :disabled="posStore.hasPendingCheckout"
                @click="showNewCustomer = true"
              />
            </div>
          </UiFormGroup>

          <!-- Retail outlets without tables never see this field. -->
          <UiFormGroup
            v-if="isLoadingTables || tableOptions.length > 0"
            label="Meja"
            is-optional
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
                :disabled="!transactionForm.outlet_id || posStore.hasPendingCheckout"
                show-clear
              />
              <Button
                v-if="transactionForm.table_id"
                severity="secondary"
                variant="outlined"
                icon="pi pi-times"
                aria-label="Hapus meja"
                :disabled="posStore.hasPendingCheckout"
                @click="transactionForm.table_id = ''"
              />
            </div>
          </UiFormGroup>
        </div>
      </div>
    </div>

    <Divider class="m-0!" />

    <div
      v-if="canSell"
      class="post-cart__footer"
      :class="{
        'post-cart__footer--mobile': isMobile,
      }"
    >
      <div class="pos-cart__section space-y-3 bg-gray-50/60 dark:bg-dark">
        <div v-if="orderDiscount > 0" class="flex items-center justify-between text-sm">
          <span class="text-gray-500 dark:text-gray-400">Diskon</span>
          <span class="font-semibold text-emerald-600 dark:text-emerald-400">-{{ getCurrency(orderDiscount) }}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Total ({{ posStore.cartItemCount }} item)
          </span>
          <span class="text-xl font-extrabold tracking-tight text-primary dark:text-primary-400">
            {{ getCurrency(posStore.cartTotal - orderDiscount) }}
          </span>
        </div>
        <div
          v-if="targetTransactionId"
          class="flex gap-2"
        >
          <Button
            label="Tambah ke Pesanan"
            icon="pi pi-plus"
            fluid
            :disabled="posStore.cartItems.length === 0 || isAddingItems || posStore.hasPendingCheckout"
            @click="onAddItemsToOrder"
          />
        </div>
        <div
          v-else
          class="grid grid-cols-2 gap-2.5"
        >
          <Button
            label="Bayar Nanti"
            severity="secondary"
            variant="outlined"
            fluid
            :disabled="isCanCheckout || isCreatingOrder"
            @click="onCreateOrder"
          />
          <Button
            label="Lanjut Bayar"
            fluid
            :disabled="isCanCheckout"
            @click="openPaymentModal"
          />
        </div>
      </div>
    </div>
  </UiCard>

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

  <CustomerFormDialog
    v-if="isCanCreateCustomer"
    v-model:visibility="showNewCustomer"
    @saved="(created) => (customer = created)"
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
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiQtyStepper from '@umkm-pos/ui/components/UiQtyStepper.vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import PaymentModal from '@/modules/transaction/components/PaymentModal.vue';
import ReceiptModal from '@/modules/transaction/components/ReceiptModal.vue';
import CustomerFormDialog from '@/modules/customers/components/CustomerFormDialog.vue';
import { getListCustomers } from '@/modules/customers/services/api.ts';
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

const { canSell, drawerId, refresh: refreshCashSession } = useCashSession();

// Receipt shown right after a successful payment
const isCanPrint = computed(() => isHasPermission(PRINT));
const isCanDiscount = computed(() => isHasPermission(DISCOUNT));
const isCanReadCustomer = computed(() => isHasPermission(CUSTOMER_READ));
const isCanCreateCustomer = computed(() => isHasPermission(CUSTOMER_CREATE));
const customer = ref<any | null>(null);
const customerQuery = ref<any>('');
const customerSuggestions = ref<any[]>([]);
const showNewCustomer = ref(false);

const searchCustomers = async (event: { query: string }) => {
  try {
    const response = await getListCustomers({ search: event.query, limit: 8 });
    customerSuggestions.value = response?.data?.data?.data || [];
  } catch {
    customerSuggestions.value = [];
  }
};

const onPickCustomer = (event: { value: any }) => {
  customer.value = event.value;
  customerQuery.value = '';
};

const showReceiptModal = ref(false);
const receiptData = ref({} as ReceiptData);

const props = defineProps({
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
// Items added to an existing order take that order's discount.
const orderDiscount = computed(() => (props.targetTransactionId ? 0 : discountAmount.value));
const payableTotal = computed(() => posStore.cartTotal - discountAmount.value);
const hasInsufficientCash = computed(() => isCashPayment.value && cashPaidAmount.value < payableTotal.value);
const cashChangeAmount = computed(() =>
  isCashPayment.value ? Math.max(0, cashPaidAmount.value - payableTotal.value) : 0,
);

// Nothing of a finished order may reach the next customer.
const resetOrder = () => {
  cashPaidAmount.value = 0;
  discountType.value = '';
  discountValue.value = null;
  customer.value = null;
  transactionForm.value.table_id = '';
};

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
      resetOrder();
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
    // An unconfirmed order can only be resent as it was.
    posStore.hasPendingCheckout ||
    isCheckingOut.value ||
    !canSell.value ||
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

    if (!canSell.value) {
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
        paymentMethod: transactionForm.value.payment_method,
        isOffline: transactionForm.value.is_offline,
        deviceId: transactionForm.value.device_id,
        clientRef: uuid(),
        tableId: transactionForm.value.table_id || undefined,
        customerId: customer.value?.id,
        cashWalletId: drawerId.value,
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
      resetOrder();
    }
  } catch (error: any) {
    console.error('Checkout error:', error);
    const rejected = isCheckoutRejected(error?.response?.status);
    if (rejected) {
      posStore.clearPendingCheckout();
      refreshCashSession();
    } else {
      // Changes made here would not be in the resent order.
      showPaymentModal.value = false;
    }
    showToast({
      type: 'error',
      title: 'Transaksi Gagal',
      message: rejected
        ? error.response?.data?.message || 'Gagal memproses transaksi'
        : 'Koneksi terputus atau server bermasalah. Tekan Kirim Ulang di keranjang agar transaksi tidak tercatat dua kali.',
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
        paymentMethod: 'pending',
        isOffline: transactionForm.value.is_offline,
        deviceId: transactionForm.value.device_id,
        clientRef: uuid(),
        tableId: transactionForm.value.table_id || undefined,
        customerId: customer.value?.id,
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
        title: 'Pesanan Dibuat',
        message: 'Pesanan berhasil dibuat, menunggu pembayaran',
      });

      posStore.completeCheckout();
      openCloseCart();

      emit('checkout-success');
      resetOrder();
    }
  } catch (error: any) {
    console.error('Create order error:', error);
    const rejected = isCheckoutRejected(error?.response?.status);
    if (rejected) {
      posStore.clearPendingCheckout();
      refreshCashSession();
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
  @apply w-full flex flex-col justify-between;
}

.pos-cart--desktop {
  @apply sticky! top-[80px]! self-start! h-[calc(100dvh-104px)]! border! border-gray-200/80! dark:border-white/10! overflow-hidden;
}

.pos-cart--mobile {
  @apply fixed! top-0! h-full! -right-full xl:right-0 xl:z-0;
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
