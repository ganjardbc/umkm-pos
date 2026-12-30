<template>
  <Dialog
    v-model:visible="visibility"
    modal
    :header="isEdit ? 'Ubah Kategori' : 'Tambah Kategori'"
    class="w-full max-w-md"
    :closable="!submitting"
  >
    <Form
      :key="formKey"
      v-slot="$form"
      :resolver="resolver"
      :initial-values="initialValues"
      class="w-full space-y-4 pt-1"
      @submit="onFormSubmit"
    >
      <UiFormGroup
        label="Nama kategori"
        variant="vertical"
        :error="$form.name?.invalid ? $form.name.error?.message : undefined"
      >
        <InputText
          name="name"
          type="text"
          placeholder="Contoh: Minuman, Makanan Ringan"
          autofocus
          fluid
          :disabled="submitting"
        />
      </UiFormGroup>

      <UiFormGroup
        label="Deskripsi"
        variant="vertical"
        :error="$form.description?.invalid ? $form.description.error?.message : undefined"
      >
        <Textarea
          name="description"
          placeholder="Keterangan singkat kategori (opsional)"
          rows="3"
          fluid
          :disabled="submitting"
        />
      </UiFormGroup>

      <UiSwitchCard
        name="is_active"
        title="Aktif"
        description="Kategori nonaktif tidak tampil saat menambah produk atau di menu QR."
      />

      <div class="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          severity="secondary"
          variant="outlined"
          label="Batal"
          size="small"
          :disabled="submitting"
          @click="visibility = false"
        />
        <Button
          type="submit"
          :label="isEdit ? 'Simpan Perubahan' : 'Simpan'"
          size="small"
          :loading="submitting"
        />
      </div>
    </Form>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form } from '@primevue/forms';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';
import { postCategories, putCategories } from '@/modules/product-categories/services/api';

const visibility = defineModel<boolean>('visibility', { required: true });

const props = defineProps<{
  category?: any | null;
}>();

const emit = defineEmits<{
  saved: [];
}>();

const isEdit = computed(() => Boolean(props.category?.id));
const submitting = ref(false);
const formKey = ref(0);

const initialValues = ref({
  name: '',
  description: '',
  is_active: true,
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().trim().min(1, 'Nama kategori wajib diisi.'),
    description: z.string().optional().default(''),
    is_active: z.boolean(),
  }),
));

watch(visibility, (open) => {
  if (!open) return;
  initialValues.value = {
    name: props.category?.name || '',
    description: props.category?.description || '',
    is_active: props.category?.is_active ?? true,
  };
  formKey.value += 1;
});

const onFormSubmit = async ({ valid, values }: any) => {
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;
    const payload = {
      name: values.name,
      description: values.description ?? '',
      is_active: Boolean(values.is_active),
    };

    const response = isEdit.value
      ? await putCategories(props.category.id, payload)
      : await postCategories(payload);

    if (response?.data?.success) {
      showToast({
        type: 'success',
        title: isEdit.value ? 'Perubahan disimpan' : 'Kategori ditambahkan',
        message: isEdit.value
          ? `${values.name} berhasil diperbarui.`
          : `${values.name} berhasil ditambahkan.`,
      });
      visibility.value = false;
      emit('saved');
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: isEdit.value ? 'Gagal memperbarui kategori' : 'Gagal menambahkan kategori',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};
</script>
