<template>
  <Dialog v-model:visible="visible" modal class="w-full max-w-md" header="Sesuaikan Saldo" :closable="!submitting">
    <div class="space-y-4">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Isi uang yang benar-benar ada di {{ wallet.name }}. Selisihnya dicatat otomatis.
      </p>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-gray-500 dark:text-gray-400">Saldo tercatat</span>
        <span class="text-xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">{{ formatCash(wallet.balance) }}</span>
      </div>
      <UiFormGroup
        label="Saldo sebenarnya"
        variant="vertical"
        :error="submitted && actual === null ? 'Saldo sebenarnya wajib diisi.' : undefined"
      >
        <InputNumber
          v-model="actual"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          fluid
          :disabled="submitting"
          placeholder="Rp 0"
        />
      </UiFormGroup>
      <UiFormGroup label="Catatan" variant="vertical" is-optional>
        <Textarea v-model="note" rows="2" maxlength="255" fluid :disabled="submitting" placeholder="Contoh: hasil hitung uang malam ini" />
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
        <Button label="Simpan" size="medium" class="w-full md:w-[128px]" :loading="submitting" @click="onSubmit" />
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
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });
let clientRef = '';

watch(visible, (v) => {
  if (!v) return;
  actual.value = null;
  note.value = '';
  submitted.value = false;
});
watch([visible, actual, note], () => { clientRef = uuid(); });

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (actual.value === null) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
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
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
