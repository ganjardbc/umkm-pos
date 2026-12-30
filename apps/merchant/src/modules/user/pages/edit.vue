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
            Edit Pengguna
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
            label="Email"
            variant="vertical"
            :error="$form.email?.invalid ? $form.email.error?.message : undefined"
          >
            <InputText
              name="email"
              type="email"
              placeholder=""
              fluid
            />
          </UiFormGroup>

          <UiFileUpload
            :previewUrl="imagePreview"
            @select="onUploadImage"
            @remove="onRemoveImage"
          />

          <UiSwitchCard
            name="is_active"
            title="Pengguna aktif"
            description="Pengguna nonaktif tidak bisa masuk ke aplikasi."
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
<script setup lang="ts">
import type { FormEdit } from '@/modules/user/services/types.ts';
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { putUser, getDetailUser } from '@/modules/user/services/api.ts';
import { setUserAvatar, removeUserAvatar } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';

const route = useRoute();
const router = useRouter();
const userID = computed(() => route.params.id as string);

const isLoaded = ref(false);
const hasExistingAvatar = ref(false);

const {
  selectedUploadId,
  imagePreview,
  onUploadImage,
  onRemoveImage,
} = useFileUpload();

const initialValues = ref<FormEdit>({
  name: '',
  email: '',
  is_active: true
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, { message: 'Nama wajib diisi.' }),
    email: z.string().email({ message: 'Format email tidak valid.' }),
    is_active: z.boolean()
  })
));

const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (valid) {
    try {
      showLoading();

      const payload = {
        name: values?.name,
        email: values?.email,
        is_active: values?.is_active,
      };
      const response = await putUser(userID.value, payload);
      const { success } = response?.data || {};

      if (success) {
        if (selectedUploadId.value) {
          await setUserAvatar(userID.value, selectedUploadId.value);
        } else if (hasExistingAvatar.value && !imagePreview.value) {
          await removeUserAvatar(userID.value);
        }
        router.back();
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Gagal Memperbarui Pengguna.',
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
    const response = await getDetailUser(userID.value);
    const { data } = response?.data || {};
    const { name, email, is_active, avatar } = data || {};

    initialValues.value = {
      name,
      email,
      is_active
    };

    if (avatar) {
      hasExistingAvatar.value = true
      imagePreview.value = avatar
    }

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
