<template>
  <div class="mx-auto w-full space-y-4">
    <div class="flex items-center gap-4">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="onCancel"
      />
      <h1 class="text-lg font-semibold">
        Tambah Pengguna
      </h1>
    </div>

    <Form
      v-slot="$form"
      :resolver="resolver"
      :initial-values="initialValues"
      class="w-full"
      @submit="onFormSubmit"
    >
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
        <!-- Main column -->
        <div class="space-y-4 lg:col-span-2">
          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">
                  Informasi pengguna
                </h2>
                <p class="text-xs text-gray-400">
                  Identitas dasar untuk akun kasir atau staf outlet.
                </p>
              </div>
            </template>

            <div class="space-y-4">
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <UiFormGroup
                  label="Nama lengkap"
                  variant="vertical"
                  :error="$form.name?.invalid ? $form.name.error?.message : undefined"
                >
                  <InputText
                    name="name"
                    type="text"
                    placeholder="Contoh: Budi Santoso"
                    autofocus
                    fluid
                  />
                </UiFormGroup>

                <UiFormGroup
                  label="Username"
                  variant="vertical"
                  :error="$form.username?.invalid ? $form.username.error?.message : undefined"
                >
                  <InputText
                    name="username"
                    type="text"
                    placeholder="Contoh: budi_kasir"
                    fluid
                  />
                </UiFormGroup>
              </div>

              <UiFormGroup
                label="Email"
                variant="vertical"
                :error="$form.email?.invalid ? $form.email.error?.message : undefined"
              >
                <InputText
                  name="email"
                  type="email"
                  placeholder="nama@domain.com"
                  fluid
                />
              </UiFormGroup>
            </div>
          </UiCard>

          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">
                  Keamanan akun
                </h2>
                <p class="text-xs text-gray-400">
                  Kata sandi awal yang dipakai pengguna untuk masuk pertama kali.
                </p>
              </div>
            </template>

            <UiFormGroup
              label="Kata sandi"
              variant="vertical"
              :error="$form.password?.invalid ? $form.password.error?.message : undefined"
            >
              <Password
                name="password"
                placeholder="Minimal 6 karakter"
                toggle-mask
                :feedback="true"
                fluid
              />
            </UiFormGroup>
          </UiCard>

          <UiSwitchCard
            name="is_active"
            title="Pengguna aktif"
            description="Pengguna nonaktif tidak bisa masuk ke aplikasi."
          />
        </div>

        <!-- Side column -->
        <div class="space-y-4 lg:sticky lg:top-4">
          <UiCard>
            <template #header>
              <h2 class="text-base font-semibold">
                Foto profil
              </h2>
            </template>

            <div class="aspect-square w-full overflow-hidden rounded-xl border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center bg-gray-50 dark:bg-dark">
              <img
                v-if="imagePreview"
                :src="imagePreview"
                alt="Pratinjau foto profil"
                class="h-full w-full object-cover"
              >
              <div
                v-else
                class="flex flex-col items-center gap-2 text-gray-400"
              >
                <i class="pi pi-user text-4xl!" />
                <span class="text-xs">Belum ada foto</span>
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <FileUpload
                mode="basic"
                accept="image/*"
                :choose-label="imagePreview ? 'Ganti foto' : 'Pilih foto'"
                custom-upload
                auto
                class="w-full"
                @select="onUploadImage"
              />
              <Button
                v-if="imagePreview"
                type="button"
                severity="danger"
                variant="text"
                size="small"
                label="Hapus foto"
                icon="pi pi-trash"
                @click="onRemoveImage"
              />
              <p class="text-xs text-gray-400">
                JPG, PNG, atau WebP, maksimal 5 MB.
              </p>
            </div>
          </UiCard>
        </div>
      </div>

      <div class="sticky bottom-4 z-10 mt-4 flex justify-end gap-4 rounded-xl bg-white p-3 shadow-md dark:bg-dark-secondary dark:shadow-xl">
        <Button
          type="button"
          severity="secondary"
          label="Batal"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="submitting"
          @click="onCancel"
        />
        <Button
          type="submit"
          label="Simpan"
          size="medium"
          class="w-full md:w-[128px]"
          :loading="submitting"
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
import { postUser } from '@/modules/user/services/api.ts';
import { setUserAvatar } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';
import Password from 'primevue/password';
import FileUpload from 'primevue/fileupload';

const router = useRouter();
const submitting = ref(false);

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
    password: z.string().min(6, { message: 'Kata sandi minimal 6 karakter.' }),
    avatar: z.string().optional(),
    is_active: z.boolean(),
  })
));

// Post Create
const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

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
      showToast({
        type: 'success',
        title: 'Pengguna ditambahkan',
        message: `${values?.name} berhasil dibuat.`,
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menambah pengguna',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};

// Methods
const onCancel = () => {
  router.back();
};
</script>
