<template>
  <div class="max-w-2xl mx-auto">
    <Form
      v-slot="$form"
      :resolver="resolver"
      :initialValues="initialValues"
      class="w-full"
      @submit="onFormSubmit"
    >
      <UiCard>
        <template #header>
          <h1 class="text-xl font-semibold">
            Tambah Pengguna
          </h1>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup
            label="Username"
            variant="vertical"
            :error="$form.username?.invalid ? $form.username.error?.message : undefined"
          >
            <InputText
              name="username"
              type="text"
              placeholder=""
              fluid
            />
          </UiFormGroup>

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

          <UiFormGroup
            label="Password"
            variant="vertical"
            :error="$form.password?.invalid ? $form.password.error?.message : undefined"
          >
            <InputText
              name="password"
              type="password"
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
import type { FormCreate } from '@/modules/user/services/types.ts';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { postUser } from '@/modules/user/services/api.ts';
import { setUserAvatar } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';

const router = useRouter();

const {
  selectedUploadId,
  imagePreview,
  onUploadImage,
  onRemoveImage,
} = useFileUpload();

// State Form
const initialValues = ref<FormCreate>({
  username: '',
  name: '',
  email: '',
  password: '',
  avatar: '',
  is_active: true,
});

const resolver = ref(zodResolver(
  z.object({
    username: z.string().min(1, { message: 'Username wajib diisi.' }),
    name: z.string().min(1, { message: 'Nama wajib diisi.' }),
    email: z.string().email({ message: 'Format email tidak valid.' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter.' }),
    avatar: z.string().optional(),
    is_active: z.boolean()
  })
));

// Post Create
const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (valid) {
    try {
      showLoading();

      const payload = {
        username: values?.username,
        name: values?.name,
        email: values?.email,
        password: values?.password,
        avatar: values?.avatar || undefined,
        is_active: values?.is_active,
      };
      const response = await postUser(payload);
      const { success, data } = response?.data || {};

      if (success) {
        if (selectedUploadId.value) {
          await setUserAvatar(data?.id, selectedUploadId.value);
        }
        router.back();
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Gagal Menambah Pengguna.',
        message: getErrorMessage(error) || 'Terjadi kesalahan.',
      });
    } finally {
      hideLoading();
    }
  }
};

// Methods
const onCancel = () => {
  router.back();
}
</script>
