<template>
  <div class="mx-auto w-full space-y-4">
    <div class="flex items-center gap-4">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="onCancel"
      />
      <h1 class="text-lg font-semibold">Catat Pembelian</h1>
    </div>

    <div>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
        <!-- Main column -->
        <div class="space-y-4 lg:col-span-2">
          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">Informasi pembelian</h2>
                <p class="text-xs text-gray-400">Supplier wajib dipilih kalau pembelian belum lunas.</p>
              </div>
            </template>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <UiFormGroup label="Supplier" variant="vertical" :error="errors.supplier">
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
              <UiFormGroup variant="vertical">
                <template #label>
                  <span class="text-sm text-gray-500 font-semibold">
                    No. nota <span class="text-xs font-normal text-gray-400">(opsional)</span>
                  </span>
                </template>
                <InputText v-model="invoiceNo" maxlength="60" placeholder="Contoh: INV-0012" aria-label="No. nota" fluid :disabled="saving" />
              </UiFormGroup>
              <UiFormGroup variant="vertical">
                <template #label>
                  <span class="text-sm text-gray-500 font-semibold">
                    Catatan <span class="text-xs font-normal text-gray-400">(opsional)</span>
                  </span>
                </template>
                <InputText v-model="note" maxlength="255" placeholder="Contoh: dikirim sore" aria-label="Catatan" fluid :disabled="saving" />
              </UiFormGroup>
            </div>
          </UiCard>

          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">Barang</h2>
                <p class="text-xs text-gray-400">Isi jumlah dalam satuan jual, lalu total yang dibayar. Contoh: 2 dus isi 24 seharga Rp120.000 diisi 48 dan 120.000.</p>
              </div>
            </template>

            <UiFormGroup label="Produk" variant="vertical" :error="errors.items">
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
            </UiFormGroup>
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
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <UiFormGroup
                    label="Jumlah"
                    variant="vertical"
                    :error="submitted && !item.qty ? 'Jumlah wajib diisi.' : undefined"
                  >
                    <InputNumber
                      v-model="item.qty"
                      :min="0"
                      :max="1000000"
                      locale="id-ID"
                      fluid
                      placeholder="0"
                      :disabled="saving"
                      :aria-label="`Jumlah ${item.name}`"
                    />
                  </UiFormGroup>
                  <UiFormGroup
                    label="Total dibayar"
                    variant="vertical"
                    :error="submitted && item.subtotal === null ? 'Total dibayar wajib diisi.' : undefined"
                  >
                    <InputNumber
                      v-model="item.subtotal"
                      mode="currency"
                      currency="IDR"
                      locale="id-ID"
                      :min="0"
                      fluid
                      placeholder="Rp 0"
                      :disabled="saving"
                      :aria-label="`Total dibayar ${item.name}`"
                    />
                  </UiFormGroup>
                </div>
                <div v-if="unitCost(item) !== null" class="text-xs text-gray-400">
                  {{ formatCash(unitCost(item)) }} per buah<template v-if="nextCost(item) !== null">
                    · modal
                    <template v-if="item.basis!.cost !== nextCost(item)">{{ formatCash(item.basis!.cost) }} → </template>
                    <span class="font-semibold text-gray-900 dark:text-gray-50">{{ formatCash(nextCost(item)) }}</span>
                  </template>
                </div>
              </li>
            </ul>
          </UiCard>
        </div>

        <!-- Side column -->
        <div class="space-y-4 lg:sticky lg:top-4">
          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">Pembayaran</h2>
                <p class="text-xs text-gray-400">Uangnya keluar dari laci atau rekening yang dipilih.</p>
              </div>
            </template>

            <div class="flex items-center justify-between gap-3">
              <span class="text-sm text-gray-500 dark:text-gray-400">Total</span>
              <span class="text-xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(total) }}</span>
            </div>
            <div v-if="unlinked.length" class="space-y-2">
              <Message severity="warn" size="small" :closable="false">
                Sudah ada belanja stok yang tercatat pada tanggal ini. Centang kalau itu untuk pembelian ini, supaya uangnya
                tidak keluar dua kali.
              </Message>
              <UiFormGroup variant="vertical" :error="errors.linked">
                <template #label><span class="text-sm text-gray-500 font-semibold">Belanja tercatat</span></template>
                <SpendingPicker v-model="entryIds" :entries="unlinked" :disabled="saving" />
              </UiFormGroup>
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
            <div v-if="!settled" class="space-y-4">
              <UiFormGroup v-if="mode === 'partial'" label="Jumlah dibayar sekarang" variant="vertical" :error="errors.amount">
                <InputNumber
                  v-model="partialAmount"
                  mode="currency"
                  currency="IDR"
                  locale="id-ID"
                  :min="0"
                  placeholder="Rp 0"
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
                :error="errors.wallet"
                :disabled="saving"
              />
              <UiFormGroup v-if="mode !== 'full'" variant="vertical">
                <template #label>
                  <span class="text-sm text-gray-500 font-semibold">
                    Jatuh tempo <span class="text-xs font-normal text-gray-400">(opsional)</span>
                  </span>
                </template>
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
          </UiCard>
        </div>
      </div>

      <!-- Same action bar as the product form -->
      <div class="sticky bottom-4 z-10 mt-4 flex justify-end gap-4 rounded-xl bg-white p-3 shadow-md dark:bg-dark-secondary dark:shadow-xl">
        <Button
          severity="secondary"
          label="Batal"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="saving"
          @click="onCancel"
        />
        <Button label="Simpan" size="medium" class="w-full md:w-[128px]" :loading="saving" @click="save" />
      </div>
    </div>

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
  getActiveSuppliers,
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
const submitted = ref(false); // Errors show from the first attempt to save, then follow the input.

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

const errors = computed(() =>
  submitted.value
    ? missing({
        mode: mode.value,
        supplierId: supplierId.value,
        items: items.value,
        walletId: walletId.value,
        partialAmount: partialAmount.value,
        linked: linked.value,
      })
    : {},
);

const onCancel = () => router.push({ name: PREFIX_ROUTE_NAME });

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
  },
  { deep: true },
);

const save = async () => {
  if (saving.value) return;
  submitted.value = true;
  if (Object.keys(errors.value).length) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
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
    fail(error, 'Pembelian gagal disimpan');
  } finally {
    saving.value = false;
  }
};

onMounted(() => {
  getActiveSuppliers()
    .then((result) => (suppliers.value = result))
    .catch((error) => fail(error, 'Supplier gagal dimuat'));
  if (canPay) {
    getWalletBalances(outlet.id)
      .then((result) => (wallets.value = result))
      .catch((error) => fail(error, 'Laci dan rekening gagal dimuat'));
  }
});
</script>
