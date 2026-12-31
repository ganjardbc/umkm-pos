<template>
  <Dialog
    v-model:visible="visibility"
    modal
    header="Batalkan Transaksi"
    class="w-full max-w-md"
  >
    <p class="text-sm text-gray-500 mb-4">
      Stok produk akan dikembalikan. Transaksi yang sudah dibatalkan tidak bisa dipulihkan.
      Untuk pesanan yang sudah dibayar, pengembalian uang tunai dicatat keluar dari laci kasir yang sedang buka.
    </p>

    <div class="space-y-4">
      <UiFormGroup label="Alasan" variant="vertical">
        <Textarea
          v-model="reason"
          class="w-full"
          rows="3"
          maxlength="255"
          placeholder="Contoh: salah input, pelanggan batal"
        />
      </UiFormGroup>

      <UiFormGroup v-if="paymentMethod !== 'pending' && wallets.length" label="Uang dikembalikan dari" variant="vertical">
        <Select
          v-model="refundWalletId"
          :options="refundOptions"
          option-label="name"
          option-value="id"
          fluid
        />
      </UiFormGroup>

      <UiFormGroup
        v-if="needsPin"
        label="PIN Manager"
        variant="vertical"
      >
        <InputText
          v-model="pin"
          type="password"
          inputmode="numeric"
          maxlength="6"
          class="w-full"
          placeholder="6 digit PIN manager atau owner"
          autocomplete="off"
        />
        <small class="text-gray-500">
          Pembatalan oleh kasir harus disetujui manager atau owner dengan PIN-nya.
        </small>
      </UiFormGroup>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button
          label="Tidak"
          severity="secondary"
          variant="outlined"
          fluid
          @click="visibility = false"
        />
        <Button
          label="Ya, Batalkan"
          severity="danger"
          fluid
          :disabled="!canSubmit"
          @click="onConfirm"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { CANCEL_APPROVE } from '@/modules/transaction/services/rbac.ts';
import { getWallets } from '@/modules/cash-session/services/api.ts';

const visibility = defineModel<boolean>('visibility', { required: true });

const props = defineProps<{
  outletId?: string;
  // 'pending' = nothing was paid, so there is nothing to refund.
  paymentMethod?: string;
}>();

const emit = defineEmits<{
  confirm: [payload: { reason: string; approver_pin?: string; refund_wallet_id?: string }];
}>();

const reason = ref('');
const pin = ref('');
const wallets = ref<{ id: string; name: string }[]>([]);
// Empty = the wallet that received the payment (the API's default).
const refundWalletId = ref('');
const refundOptions = computed(() => [
  { id: '', name: props.paymentMethod === 'cash' ? 'Asal pembayaran (laci kasir)' : 'Asal pembayaran (non-tunai)' },
  ...wallets.value,
]);

// Approvers cancel on their own authority; everyone else needs a manager's PIN.
const needsPin = computed(() => !isHasPermission(CANCEL_APPROVE));
const canSubmit = computed(
  () => reason.value.trim().length >= 3 && (!needsPin.value || /^\d{6}$/.test(pin.value)),
);

// Start empty every time the dialog opens
watch(visibility, async (open) => {
  if (!open) return;
  reason.value = '';
  pin.value = '';
  refundWalletId.value = '';
  if (!props.outletId || props.paymentMethod === 'pending') return;
  try {
    wallets.value = (await getWallets(props.outletId))?.data?.data || [];
  } catch {
    // Without the list the refund still goes back where the money came from.
    wallets.value = [];
  }
});

const onConfirm = () => {
  if (!canSubmit.value) return;
  emit('confirm', {
    reason: reason.value.trim(),
    ...(needsPin.value && { approver_pin: pin.value }),
    ...(refundWalletId.value && { refund_wallet_id: refundWalletId.value }),
  });
  visibility.value = false;
};
</script>
