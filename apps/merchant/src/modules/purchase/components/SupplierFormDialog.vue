<template>
  <Dialog v-model:visible="visible" modal :header="supplier ? 'Ubah Supplier' : 'Supplier Baru'" class="w-full max-w-md">
    <form id="supplier-form" class="space-y-4" @submit.prevent="save">
      <UiFormGroup
        label="Nama"
        variant="vertical"
        :error="submitted && !form.name.trim() ? 'Nama supplier wajib diisi.' : undefined"
      >
        <InputText v-model="form.name" class="w-full" maxlength="150" placeholder="Contoh: Toko Grosir Jaya" />
      </UiFormGroup>
      <UiFormGroup label="No. telepon" variant="vertical" is-optional>
        <InputText v-model="form.phone" class="w-full" inputmode="tel" maxlength="30" placeholder="0812xxxxxxx" />
      </UiFormGroup>
      <UiFormGroup label="Catatan" variant="vertical" is-optional>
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
      <div class="flex w-full justify-end gap-4">
        <Button
          label="Batal"
          severity="secondary"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="saving"
          @click="visible = false"
        />
        <Button label="Simpan" type="submit" form="supplier-form" size="medium" class="w-full md:w-[128px]" :loading="saving" />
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
const submitted = ref(false);

watch(visible, (open) => {
  if (!open) return;
  submitted.value = false;
  form.value = {
    name: props.supplier?.name ?? '',
    phone: props.supplier?.phone ?? '',
    note: props.supplier?.note ?? '',
  };
});

const save = async () => {
  if (saving.value) return;
  submitted.value = true;
  if (!form.value.name.trim()) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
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
