<template>
  <Dialog v-model:visible="visible" modal header="Batalkan Pembelian" class="w-full max-w-md" :closable="!submitting">
    <div class="space-y-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Stok barang dikurangi lagi{{ purchase.paid ? `, dan pembayaran ${formatCash(purchase.paid)} dikoreksi` : '' }}.
        Pembelian yang dibatalkan tidak bisa dipulihkan.
      </p>
      <p v-if="purchase.paid" class="text-sm text-gray-500 dark:text-gray-400">
        Saldo asal uangnya naik lagi, kecuali sudah dihitung sejak pembayaran, misalnya kasirnya sudah ditutup.
      </p>
      <UiFormGroup label="Alasan" variant="vertical">
        <Textarea
          v-model="reason"
          rows="2"
          maxlength="255"
          fluid
          :disabled="submitting"
          placeholder="Contoh: salah catat jumlah"
        />
      </UiFormGroup>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Tidak" severity="secondary" variant="outlined" fluid :disabled="submitting" @click="visible = false" />
        <Button
          label="Ya, Batalkan"
          severity="danger"
          fluid
          :loading="submitting"
          :disabled="!reason.trim()"
          @click="onSubmit"
        />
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
import { cancelPurchase, type PurchaseDetail } from '@/modules/purchase/services/api.ts';

const props = defineProps<{ purchase: PurchaseDetail }>();
const emit = defineEmits<{ cancelled: [purchase: PurchaseDetail, costKept: string[]] }>();
const visible = defineModel<boolean>('visible', { required: true });

const reason = ref('');
const submitting = ref(false);
const errorMessage = ref('');

watch(visible, (open) => {
  if (!open) return;
  reason.value = '';
  errorMessage.value = '';
});

const onSubmit = async () => {
  if (submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
  try {
    const { cost_kept: costKept, ...purchase } = await cancelPurchase(props.purchase.id, reason.value.trim());
    showToast({ type: 'success', title: 'Sukses', message: 'Pembelian dibatalkan' });
    visible.value = false;
    emit('cancelled', purchase, costKept);
  } catch (error: any) {
    errorMessage.value =
      error?.response?.status === 403
        ? 'Pembelian ini dibayar dari rekening yang tidak bisa kamu ubah. Minta pemilik untuk membatalkannya.'
        : getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
