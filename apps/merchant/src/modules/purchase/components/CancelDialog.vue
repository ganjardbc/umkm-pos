<template>
  <Dialog v-model:visible="visible" modal header="Batalkan Pembelian" class="w-full max-w-md" :closable="!submitting">
    <div class="space-y-4">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Stok barang dikurangi lagi{{ purchase.paid ? `, dan pembayaran ${formatCash(purchase.paid)} dikoreksi` : '' }}.
        Pembelian yang dibatalkan tidak bisa dipulihkan.
      </p>
      <p v-if="purchase.paid" class="text-sm text-gray-500 dark:text-gray-400">
        Saldo asal uangnya naik lagi, kecuali sudah dihitung sejak pembayaran, misalnya kasirnya sudah ditutup.
      </p>
      <UiFormGroup
        label="Alasan"
        variant="vertical"
        :error="submitted && !reason.trim() ? 'Alasan wajib diisi.' : undefined"
      >
        <Textarea
          v-model="reason"
          rows="2"
          maxlength="255"
          fluid
          :disabled="submitting"
          placeholder="Contoh: salah catat jumlah"
        />
      </UiFormGroup>
    </div>

    <template #footer>
      <div class="flex w-full justify-end gap-4">
        <Button
          label="Tidak"
          severity="secondary"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="submitting"
          @click="visible = false"
        />
        <Button label="Ya, Batalkan" severity="danger" size="medium" class="w-full md:w-auto" :loading="submitting" @click="onSubmit" />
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
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (message: string) => showToast({ type: 'error', title: 'Gagal', message, life: 8000 });

watch(visible, (open) => {
  if (!open) return;
  reason.value = '';
  submitted.value = false;
});

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!reason.value.trim()) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    const { cost_kept: costKept, ...purchase } = await cancelPurchase(props.purchase.id, reason.value.trim());
    showToast({ type: 'success', title: 'Sukses', message: 'Pembelian dibatalkan' });
    visible.value = false;
    emit('cancelled', purchase, costKept);
  } catch (error: any) {
    fail(
      error?.response?.status === 403
        ? 'Pembelian ini dibayar dari rekening yang tidak bisa kamu ubah. Minta pemilik untuk membatalkannya.'
        : getErrorMessage(error) || 'Terjadi kesalahan',
    );
  } finally {
    submitting.value = false;
  }
};
</script>
