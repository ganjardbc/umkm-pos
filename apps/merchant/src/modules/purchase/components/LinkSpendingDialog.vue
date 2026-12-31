<template>
  <Dialog v-model:visible="visible" modal header="Hubungkan Catatan Belanja" class="w-full max-w-md" :closable="!submitting">
    <div class="space-y-4">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Pilih belanja stok yang sudah tercatat dan ternyata untuk pembelian ini. Utangnya berkurang tanpa uang keluar
        lagi.
      </p>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-gray-500 dark:text-gray-400">Sisa utang</span>
        <span class="text-xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(purchase.debt) }}</span>
      </div>
      <UiFormGroup
        label="Belanja tercatat"
        variant="vertical"
        :error="submitted && !entryIds.length ? 'Pilih minimal satu catatan belanja.' : undefined"
      >
        <SpendingPicker v-model="entryIds" :entries="entries" :disabled="submitting" />
      </UiFormGroup>
    </div>

    <template #footer>
      <div class="flex w-full justify-end gap-4">
        <Button
          label="Batal"
          severity="secondary"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="submitting"
          @click="visible = false"
        />
        <Button label="Hubungkan" size="medium" class="w-full md:w-[128px]" :loading="submitting" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { linkSpending, type PurchaseDetail, type Spending } from '@/modules/purchase/services/api.ts';
import SpendingPicker from '@/modules/purchase/components/SpendingPicker.vue';

const props = defineProps<{ purchase: PurchaseDetail; entries: Spending[] }>();
const emit = defineEmits<{ saved: [purchase: PurchaseDetail] }>();
const visible = defineModel<boolean>('visible', { required: true });

const entryIds = ref<string[]>([]);
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });

watch(visible, (open) => {
  if (!open) return;
  entryIds.value = [];
  submitted.value = false;
});

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!entryIds.value.length) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    const purchase = await linkSpending(props.purchase.id, entryIds.value);
    showToast({ type: 'success', title: 'Sukses', message: 'Catatan belanja dihubungkan' });
    visible.value = false;
    emit('saved', purchase);
  } catch (error) {
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
