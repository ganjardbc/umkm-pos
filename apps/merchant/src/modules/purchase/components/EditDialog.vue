<template>
  <Dialog v-model:visible="visible" modal header="Ubah Pembelian" class="w-full max-w-lg" :closable="!submitting">
    <div class="space-y-3">
      <UiFormGroup label="Supplier" variant="vertical">
        <Select
          v-model="supplierId"
          :options="suppliers"
          option-label="name"
          option-value="id"
          filter
          show-clear
          fluid
          :disabled="submitting"
          placeholder="Tanpa supplier"
          empty-filter-message="Supplier tidak ditemukan"
          aria-label="Supplier"
        />
      </UiFormGroup>
      <div class="grid gap-3 sm:grid-cols-2">
        <UiFormGroup label="No. nota (opsional)" variant="vertical">
          <InputText v-model="invoiceNo" maxlength="60" fluid :disabled="submitting" aria-label="No. nota" />
        </UiFormGroup>
        <UiFormGroup v-if="total > purchase.paid" label="Jatuh tempo (opsional)" variant="vertical">
          <DatePicker
            v-model="dueOn"
            :min-date="dayjs(purchase.purchased_on).toDate()"
            date-format="dd M yy"
            :show-on-focus="false"
            :manual-input="false"
            show-icon
            show-button-bar
            fluid
            :disabled="submitting"
          />
        </UiFormGroup>
      </div>
      <UiFormGroup label="Catatan (opsional)" variant="vertical">
        <InputText v-model="note" maxlength="255" fluid :disabled="submitting" aria-label="Catatan" />
      </UiFormGroup>

      <div class="space-y-1">
        <div class="text-sm font-bold text-gray-900 dark:text-gray-50">Total dibayar per barang</div>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Jumlah barang tidak bisa diubah. Bila jumlahnya salah, batalkan lalu catat ulang.
        </p>
      </div>
      <ul class="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
        <li v-for="item in items" :key="item.id" class="grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 py-2.5">
          <div class="min-w-0">
            <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">{{ item.product_name }}</div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              {{ item.qty }} × {{ formatCash(unitCost(item) ?? 0) }}
            </div>
            <div v-if="costOf(item) !== item.cost_after" class="text-xs text-gray-500 dark:text-gray-400">
              Modal {{ formatCash(item.cost_after) }} →
              <span class="font-semibold text-gray-900 dark:text-gray-50">{{ formatCash(costOf(item) ?? 0) }}</span>
            </div>
          </div>
          <InputNumber
            v-model="item.subtotal"
            mode="currency"
            currency="IDR"
            locale="id-ID"
            :min="0"
            fluid
            :disabled="submitting"
            :aria-label="`Total dibayar ${item.product_name}`"
          />
        </li>
      </ul>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-gray-500 dark:text-gray-400">Total</span>
        <span class="text-lg font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(total) }}</span>
      </div>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Batal" severity="secondary" variant="outlined" fluid :disabled="submitting" @click="visible = false" />
        <Button label="Simpan" fluid :loading="submitting" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { nextCost, totalOf, unitCost } from '@/modules/purchase/helpers/purchase.ts';
import { getActiveSuppliers, updatePurchase, type PurchaseDetail } from '@/modules/purchase/services/api.ts';

type EditItem = Omit<PurchaseDetail['items'][number], 'subtotal'> & { subtotal: number | null };

const props = defineProps<{ purchase: PurchaseDetail }>();
const emit = defineEmits<{ saved: [purchase: PurchaseDetail, costKept: string[]] }>();
const visible = defineModel<boolean>('visible', { required: true });

const suppliers = ref<{ id: string; name: string }[]>([]);
const supplierId = ref<string | null>(null);
const invoiceNo = ref('');
const note = ref('');
const dueOn = ref<Date | null>(null);
const items = ref<EditItem[]>([]);
const submitting = ref(false);
const errorMessage = ref('');

const total = computed(() => totalOf(items.value));
const costOf = (item: EditItem) =>
  item.subtotal === props.purchase.items.find((i) => i.id === item.id)?.subtotal
    ? item.cost_after
    : nextCost({ ...item, basis: { cost: item.cost_before, stock: item.stock_before } });

// Reset only when opening, so a failed submit keeps the inputs.
watch(visible, async (open) => {
  if (!open) return;
  const { supplier, invoice_no, note: oldNote, due_on, items: lines } = props.purchase;
  supplierId.value = supplier?.id ?? null;
  invoiceNo.value = invoice_no ?? '';
  note.value = oldNote ?? '';
  dueOn.value = due_on ? dayjs(due_on).toDate() : null;
  items.value = lines.map((item) => ({ ...item }));
  errorMessage.value = '';
  suppliers.value = supplier ? [supplier] : [];
  try {
    const active = await getActiveSuppliers();
    // The current supplier stays selectable, even when no longer active.
    suppliers.value = [...suppliers.value, ...active.filter((s) => s.id !== supplier?.id)];
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Supplier gagal dimuat';
  }
});

const onSubmit = async () => {
  if (submitting.value) return;
  const empty = items.value.find((item) => item.subtotal === null);
  if (empty) {
    errorMessage.value = `Isi harga ${empty.product_name}.`;
    return;
  }
  submitting.value = true;
  errorMessage.value = '';
  try {
    const old = new Map(props.purchase.items.map((item) => [item.id, item.subtotal]));
    // Only prices the user changed, so a colleague's correction is not undone.
    const prices = items.value.filter((item) => item.subtotal !== old.get(item.id));
    const { cost_kept: costKept, ...purchase } = await updatePurchase(props.purchase.id, {
      supplier_id: supplierId.value,
      invoice_no: invoiceNo.value,
      note: note.value,
      // Hidden once paid; what was agreed stays on record.
      due_on:
        total.value > props.purchase.paid ? (dueOn.value ? dayjs(dueOn.value).format('YYYY-MM-DD') : null) : undefined,
      items: prices.map((item) => ({ id: item.id, subtotal: item.subtotal! })),
    });
    showToast({ type: 'success', title: 'Sukses', message: 'Pembelian diubah' });
    visible.value = false;
    emit('saved', purchase, costKept);
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
