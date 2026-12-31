<template>
  <Dialog
    v-model:visible="visibility"
    modal
    :class="{
      'w-full': true,
      'max-w-4xl': true,
    }"
    header="Pembayaran"
  >
    <div class="space-y-4">
      <!-- Total Tagihan: most prominent at top -->
      <div class="rounded-lg border border-gray-200 border-l-4 border-l-primary bg-gray-50 p-4 dark:border-gray-700 dark:border-l-primary-400 dark:bg-dark!">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Total Tagihan
          </span>
          <Tag
            :value="activeMethodLabel"
            severity="info"
            class="text-xs!"
          />
        </div>
        <div class="mt-1 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          {{ getCurrency(payableAmount) }}
        </div>
        <div
          v-if="discountAmount > 0"
          class="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700 space-y-1 text-xs"
        >
          <div class="flex items-center justify-between text-gray-500 dark:text-gray-400">
            <span>Subtotal</span>
            <span>{{ getCurrency(totalAmount) }}</span>
          </div>
          <div class="flex items-center justify-between font-semibold text-emerald-600 dark:text-emerald-400">
            <span>Diskon</span>
            <span>-{{ getCurrency(discountAmount) }}</span>
          </div>
        </div>
      </div>

      <UiFormGroup v-if="pickDrawer && drawers.length > 1" label="Laci Kasir" variant="vertical">
        <DrawerSelect fluid />
        <small v-if="drawerMissing" class="text-xs text-amber-600 dark:text-amber-400">Pilih laci dulu sebelum menerima pembayaran.</small>
      </UiFormGroup>

      <!-- Metode Pembayaran: icon tiles -->
      <div class="space-y-2">
        <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Metode Pembayaran
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
          <button
            v-for="method in paymentMethods"
            :key="method.value"
            type="button"
            class="flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left transition-all duration-150 cursor-pointer"
            :class="[
              payment_method === method.value
                ? 'border-primary bg-primary/10 text-primary dark:border-primary-400 dark:bg-primary-500/20 dark:text-primary-300'
                : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-dark! text-gray-600 dark:text-gray-300',
            ]"
            @click="payment_method = method.value"
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              :class="[
                payment_method === method.value
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
              ]"
            >
              <i :class="method.icon" class="text-sm!" />
            </span>
            <span class="text-sm font-semibold truncate">{{ method.label }}</span>
          </button>
        </div>
      </div>

      <!-- Cash Payment Section (with web numeric keypad) -->
      <div v-if="isPaymentMethodCash" class="w-full grid gap-4" :class="{ 'md:grid-cols-[1fr_240px]': showKeypad }">
        <div class="flex-1 space-y-3">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Uang Tunai Diterima
              </label>
              <button
                v-if="Number(cashAmount || 0) > 0"
                type="button"
                class="text-xs font-semibold text-red-500 hover:underline cursor-pointer"
                @click="onCalculatorClear"
              >
                Reset
              </button>
            </div>
            <InputNumber
              v-model="cashAmount"
              mode="currency"
              currency="IDR"
              locale="id-ID"
              :min="0"
              fluid
              placeholder="Masukkan nominal uang tunai"
            />
            <div class="grid grid-cols-4 gap-2">
              <Button
                size="small"
                class="text-xs! font-bold!"
                label="Uang Pas"
                @click="setExactAmount"
              />
              <Button
                v-for="bill in cashBills"
                :key="bill.amount"
                size="small"
                severity="secondary"
                variant="outlined"
                class="text-xs!"
                :label="bill.label"
                @click="addBill(bill.amount)"
              />
            </div>
            <Button
              size="small"
              severity="secondary"
              variant="text"
              icon="pi pi-calculator"
              :label="showKeypad ? 'Tutup keypad' : 'Nominal lain'"
              :aria-expanded="showKeypad"
              @click="showKeypad = !showKeypad"
            />
          </div>

          <!-- Live Change / Shortage Banner -->
          <div
            class="rounded-xl px-4 py-3 flex items-center justify-between text-sm transition-colors"
            :class="changeBannerClass"
          >
            <span class="font-semibold">
              {{ showShortage ? 'Kurang Bayar' : 'Kembalian' }}
            </span>
            <span class="text-base font-extrabold">
              {{ showShortage ? getCurrency(shortageAmount) : getCurrency(changeAmount) }}
            </span>
          </div>
          <p
            v-if="Number(cashAmount || 0) === 0 && payableAmount > 0"
            class="text-xs text-gray-500 dark:text-gray-400"
          >
            Masukkan nominal uang tunai atau tekan <b>Uang Pas</b> untuk melanjutkan.
          </p>
        </div>

        <div v-if="showKeypad" class="flex-1 h-full grid grid-cols-3 gap-2">
          <Button
            v-for="key in calculatorKeys"
            :key="key"
            size="large"
            severity="secondary"
            variant="outlined"
            :label="key"
            @click="onCalculatorInput(key)"
          />
          <Button
            size="medium"
            severity="warning"
            label="DEL"
            @click="onCalculatorDelete"
          />
          <Button
            size="medium"
            severity="danger"
            label="C"
            @click="onCalculatorClear"
          />
        </div>
      </div>

      <!-- Non-cash info -->
      <div
        v-else
        class="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200 flex items-center gap-2"
      >
        <i class="pi pi-info-circle shrink-0" />
        <span>
          Pastikan pembayaran <b>{{ activeMethodLabel }}</b> sebesar <b>{{ getCurrency(payableAmount) }}</b> sudah diterima sebelum menekan Bayar.
        </span>
      </div>

      <!-- Optional: Pelanggan & Diskon -->
      <Divider v-if="allowCustomer || allowDiscount" class="my-1!" />

      <div v-if="allowCustomer || allowDiscount" class="mt-3 grid gap-4 md:grid-cols-2">
        <UiFormGroup v-if="allowCustomer" label="Pelanggan (Opsional)" variant="vertical">
          <div
            v-if="customer"
            class="flex items-center justify-between rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2"
          >
            <div class="min-w-0">
              <div class="truncate text-sm font-semibold">{{ customer.name }}</div>
              <div class="text-xs text-gray-400">{{ customer.phone || 'Tanpa nomor' }}</div>
            </div>
            <Button
              icon="pi pi-times"
              severity="secondary"
              text
              rounded
              size="small"
              aria-label="Lepas pelanggan"
              @click="customer = null"
            />
          </div>
          <div
            v-else
            class="flex gap-2"
          >
            <AutoComplete
              v-model="customerQuery"
              :suggestions="customerSuggestions"
              option-label="name"
              placeholder="Cari nama atau nomor pelanggan"
              class="flex-1"
              fluid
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
              v-if="canCreateCustomer"
              icon="pi pi-user-plus"
              label="Baru"
              severity="secondary"
              variant="outlined"
              @click="showNewCustomer = true"
            />
          </div>
        </UiFormGroup>

        <UiFormGroup v-if="allowDiscount" label="Diskon (Opsional)" variant="vertical">
          <div class="flex gap-2">
            <Button
              class="w-12 shrink-0"
              label="Rp"
              :severity="discountType === 'amount' ? 'contrast' : 'secondary'"
              :variant="discountType === 'amount' ? undefined : 'outlined'"
              @click="toggleDiscountType('amount')"
            />
            <Button
              class="w-12 shrink-0"
              label="%"
              :severity="discountType === 'percent' ? 'contrast' : 'secondary'"
              :variant="discountType === 'percent' ? undefined : 'outlined'"
              @click="toggleDiscountType('percent')"
            />
            <InputNumber
              v-model="discountValue"
              :mode="discountType === 'amount' ? 'currency' : 'decimal'"
              currency="IDR"
              locale="id-ID"
              :suffix="discountType === 'percent' ? '%' : undefined"
              :min="0"
              :max="discountType === 'percent' ? 100 : totalAmount"
              :disabled="!discountType"
              :placeholder="discountType ? 'Nilai diskon' : 'Pilih Rp atau %'"
              fluid
            />
          </div>
        </UiFormGroup>
      </div>

      <!-- Mode Pesanan: toggle at the very bottom -->
      <div class="flex items-center justify-between gap-4 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3">
        <div>
          <div class="text-sm font-semibold text-gray-900 dark:text-gray-50">Pesanan Offline?</div>
          <div class="text-xs text-gray-500 dark:text-gray-400">
            {{ is_offline ? 'Dicatat sebagai pesanan offline' : 'Dicatat sebagai pesanan online' }}
          </div>
        </div>
        <InputSwitch
          v-model="is_offline"
          :binary="true"
        />
      </div>
    </div>

    <Divider class="mb-0!" />

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button
          label="Batal"
          severity="secondary"
          variant="outlined"
          fluid
          @click="visibility = false"
        />
        <Button
          label="Bayar"
          fluid
          :disabled="isCashInsufficient || drawerMissing"
          @click="onConfirm"
        />
      </div>
    </template>
  </Dialog>

  <CustomerFormDialog
    v-model:visibility="showNewCustomer"
    @saved="(created) => (customer = created)"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CustomerFormDialog from '@/modules/customers/components/CustomerFormDialog.vue';
import { getListCustomers } from '@/modules/customers/services/api.ts';
import { calcDiscountAmount, type DiscountType } from '@/modules/transaction/utils/discount.ts';

const visibility = defineModel<boolean>('visibility', { required: true });

const payment_method = defineModel<string>('paymentMethod', { required: true });
const is_offline = defineModel<boolean>('isOffline', { required: true });
const cashAmount = defineModel<number>('cashAmount', { required: true });
const discountType = defineModel<DiscountType | ''>('discountType', { default: '' });
const discountValue = defineModel<number | null>('discountValue', { default: null });

const customer = defineModel<any | null>('customer', { default: null });

const props = defineProps<{
  totalAmount: number;
  allowDiscount?: boolean;
  allowCustomer?: boolean;
  canCreateCustomer?: boolean;
  // Off on the cashier screen, which already shows the drawer.
  pickDrawer?: boolean;
}>();

const { drawers, needsDrawer } = useCashSession();
const drawerMissing = computed(() => Boolean(props.pickDrawer) && needsDrawer.value);

const emit = defineEmits<{
  confirm: [];
}>();

const paymentMethods = ref([
  { label: 'Tunai', value: 'cash', icon: 'pi pi-wallet' },
  { label: 'QRIS', value: 'qris', icon: 'pi pi-qrcode' },
  { label: 'E-Wallet', value: 'e-wallet', icon: 'pi pi-mobile' },
  { label: 'Kartu Debit', value: 'debit', icon: 'pi pi-credit-card' },
]);

const activeMethodLabel = computed(
  () => paymentMethods.value.find((m) => m.value === payment_method.value)?.label || payment_method.value,
);

const cashBills = [
  { amount: 1000, label: '+1rb' },
  { amount: 2000, label: '+2rb' },
  { amount: 5000, label: '+5rb' },
  { amount: 10000, label: '+10rb' },
  { amount: 20000, label: '+20rb' },
  { amount: 50000, label: '+50rb' },
  { amount: 100000, label: '+100rb' },
];
const calculatorKeys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '000', '0', '00'];
const calculatorBuffer = ref('0');
const showKeypad = ref(false);
watch(visibility, () => {
  showKeypad.value = false;
});
const discountAmount = computed(() =>
  props.allowDiscount ? calcDiscountAmount(props.totalAmount, discountType.value, discountValue.value) : 0,
);
const payableAmount = computed(() => props.totalAmount - discountAmount.value);
const receivedAmount = computed(() => Number(cashAmount.value || 0));
const changeAmount = computed(() => Math.max(0, receivedAmount.value - payableAmount.value));
const shortageAmount = computed(() => Math.max(0, payableAmount.value - receivedAmount.value));
const isPaymentMethodCash = computed(() => payment_method.value === 'cash');
const isCashInsufficient = computed(() => isPaymentMethodCash.value && receivedAmount.value < payableAmount.value);
const showShortage = computed(() => receivedAmount.value > 0 && isCashInsufficient.value);

const changeBannerClass = computed(() => {
  if (receivedAmount.value <= 0) {
    return 'bg-gray-100 text-gray-600 dark:bg-dark! dark:text-gray-300';
  }
  if (isCashInsufficient.value) {
    return 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  }
  return 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
});

const addBill = (value: number) => {
  const next = receivedAmount.value + value;
  cashAmount.value = next;
  calculatorBuffer.value = String(Math.floor(next));
};

const setExactAmount = () => {
  cashAmount.value = payableAmount.value;
  calculatorBuffer.value = String(Math.floor(payableAmount.value));
};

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

const toggleDiscountType = (type: DiscountType) => {
  discountType.value = discountType.value === type ? '' : type;
  discountValue.value = null;
};

// "Bayar" is already the explicit confirmation; no second dialog.
const onConfirm = () => {
  if (isCashInsufficient.value || drawerMissing.value) return;
  emit('confirm');
};

const syncCalculatorToAmount = () => {
  cashAmount.value = Number(calculatorBuffer.value || '0');
};

const onCalculatorInput = (value: string) => {
  calculatorBuffer.value = calculatorBuffer.value === '0' ? value : calculatorBuffer.value + value;
  syncCalculatorToAmount();
};

const onCalculatorDelete = () => {
  calculatorBuffer.value = calculatorBuffer.value.length > 1
    ? calculatorBuffer.value.slice(0, -1)
    : '0';
  syncCalculatorToAmount();
};

const onCalculatorClear = () => {
  calculatorBuffer.value = '0';
  syncCalculatorToAmount();
};

watch(cashAmount, (newVal: number | null) => {
  const safeValue = Math.max(0, Number(newVal || 0));
  if (safeValue !== Number(newVal || 0)) {
    cashAmount.value = safeValue;
    return;
  }
  calculatorBuffer.value = String(Math.floor(safeValue));
});

watch(payment_method, (method) => {
  if (method !== 'cash') {
    onCalculatorClear();
  }
});
</script>
