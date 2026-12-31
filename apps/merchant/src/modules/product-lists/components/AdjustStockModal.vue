<template>
  <Dialog
    v-model:visible="visibility"
    modal
    header="Sesuaikan Stok"
    class="w-full max-w-lg"
  >
    <Form
      :key="formKey"
      v-slot="$form"
      :resolver="resolver"
      :initial-values="initialValues"
      class="flex flex-col gap-4 w-full pt-1"
      @submit="onFormSubmit"
    >
      <!-- Product & Live Stock Preview -->
      <div class="flex items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dark p-3.5">
        <div class="min-w-0">
          <div class="text-xs text-gray-500 dark:text-gray-400">Produk</div>
          <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ product?.name || '-' }}
          </div>
        </div>
        <div class="text-right shrink-0">
          <div class="text-xs text-gray-500 dark:text-gray-400">Perubahan Stok</div>
          <div class="flex items-center justify-end gap-1.5 text-sm font-extrabold">
            <span class="text-gray-700 dark:text-gray-300">{{ currentStock }}</span>
            <template v-if="previewDelta($form.change_qty?.value) !== 0">
              <i class="pi pi-arrow-right text-[10px]! text-gray-400" />
              <span
                :class="
                  previewStock($form.change_qty?.value) < 0
                    ? 'text-red-600 dark:text-red-400'
                    : selectedAdjustmentType === 'increase'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                "
              >
                {{ previewStock($form.change_qty?.value) }}
              </span>
            </template>
          </div>
        </div>
      </div>

      <!-- Adjustment Type -->
      <UiFormGroup label="Tipe Penyesuaian" variant="vertical">
        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="method in adjustmentTypeOptions"
            :key="method.value"
            type="button"
            class="flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors cursor-pointer"
            :class="
              selectedAdjustmentType === method.value
                ? method.value === 'increase'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-red-500 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-950/60 dark:text-red-300'
                : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50 dark:border-gray-800 dark:bg-dark dark:text-gray-400 dark:hover:bg-white/5'
            "
            @click="onAdjustmentTypeChange(method.value)"
          >
            <i :class="['pi', method.icon, 'text-sm!']" />
            <span>{{ method.label }}</span>
          </button>
        </div>
      </UiFormGroup>

      <!-- Quantity -->
      <UiFormGroup
        label="Jumlah Perubahan"
        variant="vertical"
        :error="$form.change_qty?.invalid ? $form.change_qty.error?.message : undefined"
      >
        <InputNumber
          name="change_qty"
          placeholder="Masukkan jumlah"
          :min="1"
          fluid
        />
        <small class="text-xs text-gray-400">
          Masukkan angka positif. Tipe penyesuaian menentukan penambahan atau pengurangan.
        </small>
      </UiFormGroup>

      <!-- Reason -->
      <UiFormGroup
        label="Alasan"
        variant="vertical"
        :error="$form.reason?.invalid ? $form.reason.error?.message : undefined"
      >
        <Select
          name="reason"
          :options="reasonOptions"
          option-label="label"
          option-value="value"
          placeholder="Pilih alasan"
          fluid
        />
        <small v-if="canPurchase && $form.reason?.value === 'restock'" class="text-xs text-gray-400">
          Barang yang dibeli sebaiknya dicatat di
          <RouterLink :to="{ name: 'purchase-create' }" class="font-semibold underline">Pembelian</RouterLink>, supaya
          harga modal dan uangnya ikut tercatat.
        </small>
      </UiFormGroup>

      <div class="grid grid-cols-2 gap-2.5 w-full pt-2">
        <Button
          type="button"
          severity="secondary"
          variant="outlined"
          label="Batal"
          fluid
          @click="onCancel"
        />
        <Button
          type="submit"
          label="Simpan"
          fluid
        />
      </div>
    </Form>
  </Dialog>
</template>
<script lang="ts" setup>
import type { AdjustStock } from '@/modules/product-lists/services/types';
import { computed, ref, watch } from 'vue';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { showConfirm } from '@umkm-pos/ui/helpers/toast';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { CREATE as PURCHASE_CREATE } from '@/modules/purchase/services/rbac.ts';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { ADJUST_REASONS } from '@/modules/product-lists/helpers/stock';

const emits = defineEmits(['submit', 'cancel']);

const props = defineProps<{
  product: any | null;
}>();

const visibility = defineModel<boolean>('visibility', {
  required: true,
});

const canPurchase = isHasPermission(PURCHASE_CREATE);
const formKey = ref(0);
const currentStock = computed(() => Number(props.product?.stock_qty ?? 0));

const allReasonOptions = Object.entries(ADJUST_REASONS).map(([value, label]) => ({ label, value }));

const adjustmentTypeOptions: { label: string; value: 'increase' | 'decrease'; icon: string }[] = [
  { label: 'Tambah Stok', value: 'increase', icon: 'pi-plus-circle' },
  { label: 'Kurangi Stok', value: 'decrease', icon: 'pi-minus-circle' },
];
const selectedAdjustmentType = ref<'increase' | 'decrease'>('increase');

const reasonOptionsByType = {
  increase: ['restock', 'correction_plus', 'opname_adjustment'],
  decrease: ['damage', 'expired', 'shrinkage', 'correction_minus', 'opname_adjustment'],
} as const;

const reasonOptions = computed(() => {
  const type = selectedAdjustmentType.value;
  return allReasonOptions.filter((item) =>
    reasonOptionsByType[type].includes(item.value as never),
  );
});

const onAdjustmentTypeChange = (value: 'increase' | 'decrease') => {
  selectedAdjustmentType.value = value;
};

const previewDelta = (qty: unknown) => {
  const num = Number(qty ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return selectedAdjustmentType.value === 'decrease' ? -Math.abs(num) : Math.abs(num);
};

const previewStock = (qty: unknown) => currentStock.value + previewDelta(qty);

const initialValues = ref<AdjustStock>({
  outlet_id: '',
  product_id: '',
  adjustment_type: 'increase',
  change_qty: '',
  reason: '',
  note: '',
} as any);

watch(visibility, (open) => {
  if (!open) return;
  selectedAdjustmentType.value = 'increase';
  formKey.value += 1;
});

const resolver = ref(zodResolver(
  z.object({
    change_qty: z.number({ message: 'Jumlah wajib diisi.' }).min(1, { message: 'Jumlah minimal 1.' }),
    reason: z.string().min(1, { message: 'Alasan wajib diisi.' }),
    note: z.string().optional(),
  }),
));

const onFormSubmit = (event: any) => {
  const { valid, values = {} } = event as { valid: boolean; values?: any };
  if (valid) {
    const signedQty = selectedAdjustmentType.value === 'decrease'
      ? -Math.abs(values.change_qty)
      : Math.abs(values.change_qty);
    const newStock = currentStock.value + signedQty;

    showConfirm({
      header: 'Konfirmasi Penyesuaian Stok',
      message: `Sesuaikan stok ${props.product?.name || ''} dari ${currentStock.value} menjadi ${newStock}?`,
      rejectLabel: 'Batal',
      acceptLabel: 'Konfirmasi',
      type: 'warn',
      accept: () => {
        const payload = {
          outlet_id: getOutlet()?.id || '',
          product_id: props.product?.id,
          change_qty: signedQty,
          reason: values.reason,
          note: values.note || '',
        };
        emits('submit', payload);
      },
    });
  }
};

const onCancel = () => {
  emits('cancel');
};
</script>
