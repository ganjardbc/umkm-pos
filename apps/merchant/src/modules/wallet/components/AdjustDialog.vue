<template>
  <Dialog v-model:visible="visible" modal class="w-full max-w-md" header="Sesuaikan Saldo" :closable="!submitting">
    <div class="space-y-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Isi uang yang benar-benar ada di {{ wallet.name }}. Selisihnya dicatat otomatis.
      </p>
      <div class="flex justify-between gap-3 text-sm">
        <span class="text-gray-500 dark:text-gray-400">Saldo tercatat</span>
        <span class="font-bold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(wallet.balance) }}</span>
      </div>
      <UiFormGroup label="Saldo sebenarnya" variant="vertical">
        <InputNumber
          v-model="actual"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          fluid
          :disabled="submitting"
          placeholder="Masukkan saldo"
        />
      </UiFormGroup>
      <UiFormGroup label="Catatan" variant="vertical">
        <Textarea v-model="note" rows="2" maxlength="255" fluid :disabled="submitting" placeholder="Catatan (opsional)" />
      </UiFormGroup>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Batal" severity="secondary" variant="outlined" fluid :disabled="submitting" @click="visible = false" />
        <Button label="Simpan" fluid :loading="submitting" :disabled="submitting || actual === null" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { uuid } from '@/modules/cashier/helpers/cart.ts';
import { adjustBalance, type Wallet } from '@/modules/wallet/services/api.ts';

const props = defineProps<{ wallet: Wallet }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const actual = ref<number | null>(null);
const note = ref('');
const submitting = ref(false);
const errorMessage = ref('');
let clientRef = '';

watch(visible, (v) => {
  if (!v) return;
  actual.value = null;
  note.value = '';
  errorMessage.value = '';
});
watch([visible, actual, note], () => { clientRef = uuid(); });

const onSubmit = async () => {
  if (actual.value === null || submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
  try {
    const result = await adjustBalance(props.wallet.id, {
      actual_balance: actual.value,
      note: note.value.trim() || undefined,
      client_ref: clientRef,
    });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: result.entry ? 'Saldo disesuaikan' : 'Saldo sudah cocok, tidak ada yang dicatat',
    });
    visible.value = false;
    emit('saved');
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
