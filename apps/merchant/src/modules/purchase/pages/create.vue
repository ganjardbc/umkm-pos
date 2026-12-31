<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">Catat Pembelian</h1>
    </div>

    <UiCard>
      <div class="grid gap-3 md:grid-cols-2">
        <UiFormGroup label="Supplier" variant="vertical">
          <div class="flex gap-2">
            <Select
              v-model="supplierId"
              :options="suppliers"
              option-label="name"
              option-value="id"
              filter
              show-clear
              fluid
              :disabled="saving"
              placeholder="Tanpa supplier"
              empty-message="Belum ada supplier"
              empty-filter-message="Supplier tidak ditemukan"
              aria-label="Supplier"
            />
            <Button
              icon="pi pi-plus"
              severity="secondary"
              variant="outlined"
              aria-label="Supplier baru"
              class="shrink-0"
              :disabled="saving"
              @click="showSupplier = true"
            />
          </div>
        </UiFormGroup>
        <UiFormGroup label="Tanggal" variant="vertical">
          <DatePicker
            v-model="date"
            :max-date="new Date()"
            date-format="dd M yy"
            :show-on-focus="false"
            :manual-input="false"
            show-icon
            fluid
            :disabled="saving"
          />
        </UiFormGroup>
        <UiFormGroup label="No. nota (opsional)" variant="vertical">
          <InputText v-model="invoiceNo" maxlength="60" fluid :disabled="saving" />
        </UiFormGroup>
        <UiFormGroup label="Catatan (opsional)" variant="vertical">
          <InputText v-model="note" maxlength="255" fluid :disabled="saving" />
        </UiFormGroup>
      </div>
    </UiCard>

    <UiCard>
      <div class="space-y-1">
        <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">Barang</h2>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Isi jumlah dalam satuan jual, lalu total yang dibayar. Contoh: 2 dus isi 24 seharga Rp120.000 diisi 48 dan
          120.000.
        </p>
      </div>
      <AutoComplete
        v-model="query"
        :suggestions="suggestions"
        option-label="name"
        placeholder="Cari produk untuk ditambahkan..."
        empty-search-message="Produk tidak ditemukan"
        fluid
        :disabled="saving"
        @complete="searchProducts"
        @option-select="addProduct"
      />
      <ul v-if="items.length" class="divide-y divide-gray-100 dark:divide-gray-700">
        <li v-for="item in items" :key="item.product_id" class="space-y-2 py-3 last:pb-0">
          <div class="flex items-center gap-2">
            <span class="min-w-0 flex-1 text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
              {{ item.name }}
            </span>
            <Button
              icon="pi pi-trash"
              severity="danger"
              variant="text"
              size="small"
              :aria-label="`Hapus ${item.name}`"
              :disabled="saving"
              @click="items = items.filter((i) => i !== item)"
            />
          </div>
          <div class="grid grid-cols-[1fr_2fr] gap-2 sm:max-w-md">
            <InputNumber
              v-model="item.qty"
              :min="0"
              :max="1000000"
              locale="id-ID"
              fluid
              placeholder="Jumlah"
              :disabled="saving"
              :aria-label="`Jumlah ${item.name}`"
            />
            <InputNumber
              v-model="item.subtotal"
              mode="currency"
              currency="IDR"
              locale="id-ID"
              :min="0"
              fluid
              placeholder="Total dibayar"
              :disabled="saving"
              :aria-label="`Total dibayar ${item.name}`"
            />
          </div>
          <div v-if="unitCost(item) !== null" class="text-xs text-gray-500 dark:text-gray-400">
            {{ formatCash(unitCost(item)) }} per buah<template v-if="nextCost(item) !== null">
              · modal
              <template v-if="item.basis!.cost !== nextCost(item)">{{ formatCash(item.basis!.cost) }} → </template>
              <span class="font-semibold text-gray-900 dark:text-gray-50">{{ formatCash(nextCost(item)) }}</span>
            </template>
          </div>
        </li>
      </ul>
    </UiCard>

    <UiCard>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-gray-500 dark:text-gray-400">Total</span>
        <span class="text-xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(total) }}</span>
      </div>
      <div v-if="unlinked.length" class="space-y-2">
        <Message severity="warn" size="small" :closable="false">
          Sudah ada belanja stok yang tercatat pada tanggal ini. Centang kalau itu untuk pembelian ini, supaya uangnya
          tidak keluar dua kali.
        </Message>
        <SpendingPicker v-model="entryIds" :entries="unlinked" :disabled="saving" />
        <div v-if="linked && rest > 0" class="flex items-center justify-between gap-3 text-sm">
          <span class="text-gray-500 dark:text-gray-400">Sisa yang belum dibayar</span>
          <span class="font-bold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(rest) }}</span>
        </div>
      </div>
      <SelectButton
        v-if="!settled"
        v-model="mode"
        :options="MODES"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :disabled="saving"
        aria-label="Cara bayar"
      />
      <div v-if="!settled" class="grid gap-3 md:grid-cols-2">
        <UiFormGroup v-if="mode === 'partial'" label="Jumlah dibayar sekarang" variant="vertical">
          <InputNumber
            v-model="partialAmount"
            mode="currency"
            currency="IDR"
            locale="id-ID"
            :min="0"
            fluid
            :disabled="saving"
            aria-label="Jumlah dibayar sekarang"
          />
        </UiFormGroup>
        <PaymentFields
          v-if="mode !== 'credit'"
          v-model:wallet-id="walletId"
          v-model:date="paidOn"
          :wallets="wallets"
          :amount="paying"
          :disabled="saving"
        />
        <UiFormGroup v-if="mode !== 'full'" label="Jatuh tempo (opsional)" variant="vertical">
          <DatePicker
            v-model="dueOn"
            :min-date="date"
            date-format="dd M yy"
            :show-on-focus="false"
            :manual-input="false"
            show-icon
            show-button-bar
            fluid
            :disabled="saving"
          />
        </UiFormGroup>
      </div>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
      <Button label="Simpan Pembelian" fluid :loading="saving" @click="save" />
    </UiCard>

    <SupplierFormDialog v-model:visible="showSupplier" :supplier="null" @saved="onSupplierAdded" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { uuid } from '@/modules/cashier/helpers/cart.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getListProduct } from '@/modules/product-lists/services/api.ts';
import { getWalletBalances, type Wallet } from '@/modules/wallet/services/api.ts';
import { CREATE as WALLET_CREATE } from '@/modules/wallet/services/rbac.ts';
import {
  missing,
  nextCost,
  restOf,
  totalOf,
  unitCost,
  type DraftItem,
  type PayMode,
} from '@/modules/purchase/helpers/purchase.ts';
import {
  createPurchase,
  getCostBasis,
  getSuppliers,
  getUnlinkedSpending,
  type Spending,
  type Supplier,
} from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { paymentInput } from '@/modules/purchase/services/payment.ts';
import PaymentFields from '@/modules/purchase/components/PaymentFields.vue';
import SpendingPicker from '@/modules/purchase/components/SpendingPicker.vue';
import SupplierFormDialog from '@/modules/purchase/components/SupplierFormDialog.vue';

const MAX_ITEMS = 100; // The API's limit.
const canPay = isHasPermission(WALLET_CREATE);
const MODES: { label: string; value: PayMode }[] = [
  ...(canPay
    ? [
        { label: 'Lunas', value: 'full' as const },
        { label: 'Sebagian', value: 'partial' as const },
      ]
    : []),
  { label: 'Tempo', value: 'credit' },
];

const router = useRouter();
const outlet = getOutlet();
const day = (value: Date) => dayjs(value).format('YYYY-MM-DD');

const suppliers = ref<Supplier[]>([]);
const supplierId = ref<string | null>(null);
const date = ref(new Date());
const invoiceNo = ref('');
const note = ref('');
const items = ref<DraftItem[]>([]);
const mode = ref<PayMode>(canPay ? 'full' : 'credit');
const wallets = ref<Wallet[]>([]);
const walletId = ref<string | null>(null);
const partialAmount = ref<number | null>(null);
const paidOn = ref(new Date());
const dueOn = ref<Date | null>(null);
const saving = ref(false);
const errorMessage = ref('');

const total = computed(() => totalOf(items.value));
// Shopping already recorded from Kas & Rekening or the drawer on the same day.
const unlinked = ref<Spending[]>([]);
const entryIds = ref<string[]>([]);
const linked = computed(() =>
  unlinked.value.reduce((sum, entry) => sum + (entryIds.value.includes(entry.id) ? entry.amount : 0), 0),
);
const rest = computed(() => restOf(total.value, linked.value));
const settled = computed(() => linked.value > 0 && rest.value === 0);
const paying = computed(() =>
  settled.value || mode.value === 'credit' ? 0 : mode.value === 'full' ? Math.max(rest.value, 0) : partialAmount.value ?? 0,
);

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

const showSupplier = ref(false);
const onSupplierAdded = (supplier: Supplier) => {
  suppliers.value.push(supplier);
  supplierId.value = supplier.id;
};

interface ProductOption {
  id: string;
  name: string;
}
const query = ref<string | ProductOption>('');
const suggestions = ref<ProductOption[]>([]);
const searchProducts = async (event: { query: string }) => {
  try {
    const response = await getListProduct({ outlet_id: outlet.id, search: event.query, limit: 20 });
    const chosen = new Set(items.value.map((item) => item.product_id));
    suggestions.value = (response.data.data.data as ProductOption[]).filter((product) => !chosen.has(product.id));
  } catch (error) {
    suggestions.value = [];
    fail(error, 'Produk gagal dicari');
  }
};
const addProduct = async ({ value }: { value: ProductOption }) => {
  query.value = '';
  if (items.value.some((item) => item.product_id === value.id)) return;
  if (items.value.length >= MAX_ITEMS) {
    showToast({ type: 'warn', title: 'Penuh', message: `Paling banyak ${MAX_ITEMS} jenis barang per pembelian.` });
    return;
  }
  items.value.push({ product_id: value.id, name: value.name, qty: null, subtotal: null, basis: null });
  const item = items.value[items.value.length - 1]!;
  try {
    item.basis = await getCostBasis(value.id);
  } catch (error) {
    // Only the preview of the new cost is lost.
    fail(error, 'Harga modal gagal dimuat');
  }
};

watch(
  date,
  async (value) => {
    paidOn.value = value;
    if (dueOn.value && dueOn.value < value) dueOn.value = null;
    unlinked.value = [];
    entryIds.value = [];
    try {
      const found = await getUnlinkedSpending({ outlet_id: outlet.id, date_from: day(value), date_to: day(value) });
      if (date.value === value) unlinked.value = found;
    } catch (error) {
      fail(error, 'Belanja yang sudah tercatat gagal diperiksa');
    }
  },
  { immediate: true },
);

// Retrying the same purchase keeps its ref (recorded once); changing it is a new one.
let clientRef = uuid();
watch(
  [supplierId, date, invoiceNo, note, items, mode, walletId, partialAmount, paidOn, dueOn, entryIds],
  () => {
    clientRef = uuid();
    errorMessage.value = '';
  },
  { deep: true },
);

const save = async () => {
  if (saving.value) return;
  const problem = missing({
    mode: mode.value,
    supplierId: supplierId.value,
    items: items.value,
    walletId: walletId.value,
    partialAmount: partialAmount.value,
    linked: linked.value,
  });
  errorMessage.value = problem ?? '';
  if (problem) return;
  saving.value = true;
  try {
    const result = await createPurchase({
      outlet_id: outlet.id,
      supplier_id: supplierId.value ?? undefined,
      purchased_on: day(date.value),
      due_on: mode.value !== 'full' && dueOn.value ? day(dueOn.value) : undefined,
      invoice_no: invoiceNo.value.trim() || undefined,
      note: note.value.trim() || undefined,
      items: items.value.map((item) => ({ product_id: item.product_id, qty: item.qty!, subtotal: item.subtotal! })),
      entry_ids: entryIds.value.length ? entryIds.value : undefined,
      payment:
        settled.value || mode.value === 'credit'
          ? undefined
          : paymentInput(wallets.value, walletId.value!, paying.value, paidOn.value),
      client_ref: clientRef,
    });
    showToast({
      type: result.wallet_negative ? 'warn' : 'success',
      title: result.wallet_negative ? 'Tersimpan, saldo minus' : 'Sukses',
      message: 'Pembelian tersimpan',
    });
    router.replace({ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id: result.id } });
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Pembelian gagal disimpan';
  } finally {
    saving.value = false;
  }
};

// The supplier endpoint caps a page at 100, so walk every page.
const loadSuppliers = async () => {
  const all: Supplier[] = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await getSuppliers({ page, limit: 100, is_active: true });
    all.push(...data);
    if (page >= meta.totalPages) break;
  }
  suppliers.value = all;
};

onMounted(() => {
  loadSuppliers().catch((error) => fail(error, 'Supplier gagal dimuat'));
  if (canPay) {
    getWalletBalances(outlet.id)
      .then((result) => (wallets.value = result))
      .catch((error) => fail(error, 'Laci dan rekening gagal dimuat'));
  }
});
</script>
