<template>
  <Dialog
    v-model:visible="visible"
    modal
    class="w-full max-w-md"
    :header="wallet ? 'Ubah Wallet' : 'Tambah Wallet'"
    :closable="!submitting"
  >
    <div class="space-y-3">
      <UiFormGroup label="Nama" variant="vertical">
        <InputText v-model="name" maxlength="100" fluid :disabled="submitting" placeholder="Contoh: BCA Toko" />
      </UiFormGroup>
      <UiFormGroup label="Jenis" variant="vertical">
        <Select v-model="type" :options="WALLET_TYPES" option-label="label" option-value="value" fluid :disabled="submitting" />
      </UiFormGroup>
      <label v-if="!wallet && isOwner && type !== 'cash'" class="flex items-center gap-2 text-sm">
        <Checkbox v-model="shared" binary :disabled="submitting" />
        <span>Dipakai bersama semua outlet</span>
      </label>
      <Message v-if="!wallet && type === 'cash'" severity="warn" size="small">
        Bila outlet punya lebih dari satu laci, setiap perangkat harus memilih lacinya sebelum berjualan.
        Aplikasi mobile belum bisa memilih laci, jadi tidak bisa menerima pembayaran di outlet ini.
      </Message>
      <Message v-if="errorMessage" severity="error" size="small">{{ errorMessage }}</Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Batal" severity="secondary" variant="outlined" fluid :disabled="submitting" @click="visible = false" />
        <Button label="Simpan" fluid :loading="submitting" :disabled="submitting || !name.trim()" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getRole } from '@/helpers/auth.ts';
import { createWallet, updateWallet, type Wallet } from '@/modules/wallet/services/api.ts';
import { WALLET_TYPES } from '@/modules/wallet/services/categories.ts';

const props = defineProps<{ wallet: Wallet | null; outletId: string }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

// The API enforces this too; hiding the choice just avoids a sure refusal.
const isOwner = getRole()?.name === 'owner';

const name = ref('');
const type = ref<Wallet['type']>('bank');
const shared = ref(false);
const submitting = ref(false);
const errorMessage = ref('');

watch(visible, (v) => {
  if (!v) return;
  name.value = props.wallet?.name ?? '';
  type.value = props.wallet?.type ?? 'bank';
  shared.value = false;
  errorMessage.value = '';
});

const onSubmit = async () => {
  if (!name.value.trim() || submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
  try {
    if (props.wallet) {
      await updateWallet(props.wallet.id, { name: name.value.trim(), type: type.value });
    } else {
      await createWallet({
        name: name.value.trim(),
        type: type.value,
        outlet_id: shared.value && type.value !== 'cash' ? undefined : props.outletId,
      });
    }
    showToast({ type: 'success', title: 'Sukses', message: 'Wallet tersimpan' });
    visible.value = false;
    emit('saved');
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
