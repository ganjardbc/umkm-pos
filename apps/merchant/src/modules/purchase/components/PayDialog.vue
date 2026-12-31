<template>
  <Dialog v-model:visible="visible" modal header="Bayar Utang" class="w-full max-w-md" :closable="!submitting">
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-gray-500 dark:text-gray-400">Sisa utang</span>
        <span class="text-xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(purchase.debt) }}</span>
      </div>
      <UiFormGroup
        label="Jumlah dibayar"
        variant="vertical"
        :error="submitted && !amount ? 'Isi jumlah yang dibayar.' : undefined"
      >
        <InputNumber
          v-model="amount"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          :max="purchase.debt"
          placeholder="Rp 0"
          fluid
          :disabled="submitting"
        />
      </UiFormGroup>
      <PaymentFields
        v-model:wallet-id="walletId"
        v-model:date="date"
        :wallets="wallets"
        :amount="amount ?? 0"
        :error="submitted && !walletId ? 'Pilih sumber uangnya.' : undefined"
        :disabled="submitting"
      />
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
        <Button label="Bayar" size="medium" class="w-full md:w-[128px]" :loading="submitting" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { getOutlet } from '@/helpers/auth.ts';
import { uuid } from '@/modules/cashier/helpers/cart.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getWalletBalances, type Wallet } from '@/modules/wallet/services/api.ts';
import { payPurchase, type PurchaseDetail } from '@/modules/purchase/services/api.ts';
import { paymentInput } from '@/modules/purchase/services/payment.ts';
import PaymentFields from '@/modules/purchase/components/PaymentFields.vue';

const props = defineProps<{ purchase: PurchaseDetail }>();
const emit = defineEmits<{ saved: [purchase: PurchaseDetail] }>();
const visible = defineModel<boolean>('visible', { required: true });

const wallets = ref<Wallet[]>([]);
const walletId = ref<string | null>(null);
const amount = ref<number | null>(null);
const date = ref(new Date());
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });
let clientRef = '';

// Reset only when opening, so a failed submit keeps the inputs.
watch(visible, async (open) => {
  if (!open) return;
  walletId.value = null;
  amount.value = props.purchase.debt;
  date.value = new Date();
  submitted.value = false;
  try {
    wallets.value = await getWalletBalances(getOutlet().id);
  } catch (error) {
    fail(error, 'Laci dan rekening gagal dimuat');
  }
});
// Retrying the same payment keeps its ref (recorded once); changing it is a new one.
watch([visible, walletId, amount, date], () => { clientRef = uuid(); });

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!amount.value || !walletId.value) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    const result = await payPurchase(props.purchase.id, {
      ...paymentInput(wallets.value, walletId.value, amount.value, date.value),
      client_ref: clientRef,
    });
    showToast({
      type: result.wallet_negative ? 'warn' : 'success',
      title: result.wallet_negative ? 'Tersimpan, saldo minus' : 'Sukses',
      message: 'Pembayaran tersimpan',
    });
    visible.value = false;
    emit('saved', result);
  } catch (error) {
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
