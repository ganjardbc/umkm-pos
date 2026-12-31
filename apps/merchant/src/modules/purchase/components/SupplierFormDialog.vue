<template>
  <Dialog v-model:visible="visible" modal :header="supplier ? 'Ubah Supplier' : 'Supplier Baru'" class="w-full max-w-md">
    <form id="supplier-form" class="space-y-4" @submit.prevent="save">
      <UiFormGroup label="Nama" variant="vertical">
        <InputText v-model="form.name" class="w-full" maxlength="150" placeholder="Contoh: Toko Grosir Jaya" />
      </UiFormGroup>
      <UiFormGroup label="No. telepon (opsional)" variant="vertical">
        <InputText v-model="form.phone" class="w-full" inputmode="tel" maxlength="30" placeholder="0812xxxxxxx" />
      </UiFormGroup>
      <UiFormGroup label="Catatan (opsional)" variant="vertical">
        <Textarea
          v-model="form.note"
          class="w-full"
          rows="2"
          maxlength="255"
          placeholder="Contoh: kirim tiap Senin, tempo 14 hari"
        />
      </UiFormGroup>
    </form>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button label="Batal" severity="secondary" variant="outlined" fluid @click="visible = false" />
        <Button label="Simpan" type="submit" form="supplier-form" fluid :disabled="!form.name.trim()" :loading="saving" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { createSupplier, updateSupplier, type Supplier } from '@/modules/purchase/services/api.ts';

const props = defineProps<{ supplier: Supplier | null }>();
const visible = defineModel<boolean>('visible', { required: true });
const emit = defineEmits<{ saved: [supplier: Supplier] }>();

const form = ref({ name: '', phone: '', note: '' });
const saving = ref(false);

watch(visible, (open) => {
  if (!open) return;
  form.value = {
    name: props.supplier?.name ?? '',
    phone: props.supplier?.phone ?? '',
    note: props.supplier?.note ?? '',
  };
});

const save = async () => {
  if (!form.value.name.trim() || saving.value) return;
  saving.value = true;
  try {
    const saved = props.supplier
      ? await updateSupplier(props.supplier.id, form.value)
      : await createSupplier(form.value);
    showToast({ type: 'success', title: 'Sukses', message: 'Supplier disimpan' });
    visible.value = false;
    emit('saved', saved);
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Supplier gagal disimpan' });
  } finally {
    saving.value = false;
  }
};
</script>
