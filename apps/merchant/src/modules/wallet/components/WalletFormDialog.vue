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
        <Select v-model="type" :options="typeOptions" option-label="label" option-value="value" fluid :disabled="submitting" />
      </UiFormGroup>
      <label v-if="!wallet && isOwner && type !== 'cash'" class="flex items-center gap-2 text-sm">
        <Checkbox v-model="shared" binary :disabled="submitting" />
        <span>Dipakai bersama semua outlet</span>
      </label>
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
import { computed, ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getRole } from '@/helpers/auth.ts';
import { createWallet, updateWallet, type Wallet } from '@/modules/wallet/services/api.ts';
import { WALLET_TYPES } from '@/modules/wallet/services/categories.ts';

const props = defineProps<{ wallet: Wallet | null; outletId: string; hasDrawer: boolean }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

// The API enforces both rules; hiding the choices just avoids a sure refusal.
const isOwner = getRole()?.name === 'owner';
const typeOptions = computed(() =>
  WALLET_TYPES.filter((t) => t.value !== 'cash' || !props.hasDrawer || props.wallet?.type === 'cash'),
);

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
