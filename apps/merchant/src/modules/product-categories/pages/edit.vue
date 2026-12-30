<template>
  <div class="max-w-2xl mx-auto">
    <Form
      v-if="isLoaded"
      v-slot="$form"
      :resolver="resolver"
      :initialValues="initialValues"
      class="w-full"
      @submit="onFormSubmit"
    >
      <UiCard>
        <template #header>
          <h1 class="text-xl font-semibold">
            Ubah Kategori
          </h1>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup
            label="Nama"
            variant="vertical"
            :error="$form.name?.invalid ? $form.name.error?.message : undefined"
          >
            <InputText
              name="name"
              type="text"
              placeholder=""
              fluid
            />
          </UiFormGroup>
          <UiFormGroup
            label="Deskripsi"
            variant="vertical"
            :error="$form.description?.invalid ? $form.description.error?.message : undefined"
          >
            <Textarea
              name="description"
              placeholder=""
              fluid
            />
          </UiFormGroup>
          <UiSwitchCard
            name="is_active"
            title="Aktif"
            description="Kategori nonaktif tidak tampil saat menambah produk atau di menu QR."
          />
        </div>
      </UiCard>

      <div class="sticky bottom-4 z-10 mt-4 flex justify-end gap-4 rounded-xl bg-white p-3 shadow-md dark:bg-dark-secondary dark:shadow-xl">
        <Button
          type="button"
          severity="secondary"
          label="Batal"
          size="medium"
          class="w-full md:w-[128px]"
          @click="onCancel"
        />
        <Button
          type="submit"
          label="Simpan"
          size="medium"
          class="w-full md:w-[128px]"
        />
      </div>
    </Form>
  </div>
</template>
<script lang="ts" setup>
import type { FormCreate } from '@/modules/product-categories/services/types';
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { putCategories, getDetailCategories } from '@/modules/product-categories/services/api';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';

const route = useRoute();
const router = useRouter();
const categoryID = computed(() => route.params.id as string);

const isLoaded = ref(false);
const initialValues = ref<FormCreate>({
  name: '',
  description: '',
  is_active: true
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, 'Nama wajib diisi.'),
    description: z.string(),
    is_active: z.boolean()
  })
));

// Submit Edit
const onFormSubmit = async ({ valid, values }: any) => {
  console.log('onFormSubmit', valid, values);
  if (valid) {
    try {
      showLoading();

      const payload = {
        name: values?.name,
        description: values?.description,
        is_active: values?.is_active,
      };
      const response = await putCategories(categoryID.value, payload);
      const { success } = response?.data || {};

      if (success) {
        router.back();
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Gagal Memperbarui Kategori.',
        message: getErrorMessage(error) || 'Terjadi kesalahan.',
      });
    } finally {
      hideLoading();
    }
  }
};

const onCancel = () => {
  router.back();
};

// Fetch Detail
const fetchDetail = async () => {
  try {
    const response = await getDetailCategories(categoryID.value);
    const { data } = response?.data || {};
    const { name, description, is_active } = data || {};

    initialValues.value = {
      name,
      description,
      is_active
    };

    isLoaded.value = true;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
};

onMounted(() => {
  fetchDetail();
});
</script>
