<template>
  <Dialog v-model:visible="visible" modal header="Hubungkan Catatan Belanja" class="w-full max-w-md" :closable="!submitting">
    <div class="space-y-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Pilih belanja stok yang sudah tercatat dan ternyata untuk pembelian ini. Utangnya berkurang tanpa uang keluar
        lagi. Sisa utang {{ formatCash(purchase.debt) }}.
      </p>
      <div class="max-h-72 overflow-y-auto">
        <SpendingPicker v-model="entryIds" :entries="entries" :disabled="submitting" />
      </div>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Batal" severity="secondary" variant="outlined" fluid :disabled="submitting" @click="visible = false" />
        <Button label="Hubungkan" fluid :loading="submitting" :disabled="!entryIds.length" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { linkSpending, type PurchaseDetail, type Spending } from '@/modules/purchase/services/api.ts';
import SpendingPicker from '@/modules/purchase/components/SpendingPicker.vue';

const props = defineProps<{ purchase: PurchaseDetail; entries: Spending[] }>();
const emit = defineEmits<{ saved: [purchase: PurchaseDetail] }>();
const visible = defineModel<boolean>('visible', { required: true });

const entryIds = ref<string[]>([]);
const submitting = ref(false);
const errorMessage = ref('');

watch(visible, (open) => {
  if (!open) return;
  entryIds.value = [];
  errorMessage.value = '';
});
watch(entryIds, () => { errorMessage.value = ''; });

const onSubmit = async () => {
  if (submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
  try {
    const purchase = await linkSpending(props.purchase.id, entryIds.value);
    showToast({ type: 'success', title: 'Sukses', message: 'Catatan belanja dihubungkan' });
    visible.value = false;
    emit('saved', purchase);
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
