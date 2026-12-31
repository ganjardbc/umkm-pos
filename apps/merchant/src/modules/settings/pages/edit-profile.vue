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
        Ubah Profil
      </h1>
    </div>

    <UiLoading
      v-if="!isLoaded"
      message="Memuat profil..."
    />

    <Form
      v-else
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
                  Informasi pribadi
                </h2>
                <p class="text-xs text-gray-400">
                  Nama dan biodata yang ditampilkan di akun Anda.
                </p>
              </div>
            </template>

            <div class="space-y-4">
              <UiFormGroup
                label="Nama lengkap"
                variant="vertical"
                :error="$form.name?.invalid ? $form.name.error?.message : undefined"
              >
                <InputText
                  name="name"
                  type="text"
                  placeholder="Masukkan nama lengkap Anda"
                  autofocus
                  fluid
                />
              </UiFormGroup>

              <UiFormGroup
                label="Bio"
                variant="vertical"
                :error="$form.bio?.invalid ? $form.bio.error?.message : undefined"
              >
                <Textarea
                  name="bio"
                  placeholder="Ceritakan singkat tentang diri Anda"
                  rows="4"
                  fluid
                />
              </UiFormGroup>
            </div>
          </UiCard>

          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">
                  Kontak
                </h2>
                <p class="text-xs text-gray-400">
                  Informasi kontak yang terhubung dengan akun Anda.
                </p>
              </div>
            </template>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <UiFormGroup
                label="Nomor telepon"
                variant="vertical"
                :error="$form.phone?.invalid ? $form.phone.error?.message : undefined"
              >
                <InputText
                  name="phone"
                  type="tel"
                  placeholder="Contoh: 08123456789"
                  fluid
                />
              </UiFormGroup>

              <UiFormGroup label="Email" variant="vertical">
                <InputText
                  :model-value="initialValues.email"
                  type="email"
                  disabled
                  fluid
                />
                <small class="text-xs text-gray-400">
                  Untuk mengganti email, gunakan menu Ubah Email.
                </small>
              </UiFormGroup>
            </div>
          </UiCard>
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
                JPG, PNG, atau WebP, maksimal 5 MB. Foto persegi paling pas untuk foto profil.
              </p>
            </div>
          </UiCard>
        </div>
      </div>

      <!-- Actions stay in reach while scrolling -->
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
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { isHasPermission, getUser } from '@/helpers/auth.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import Button from 'primevue/button';
import FileUpload from 'primevue/fileupload';
import { Form } from '@primevue/forms';
import { getProfile, updateProfile } from '@/modules/settings/services/api.ts';
import { setUserAvatar, removeUserAvatar } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import { PROFILE_READ } from '@/modules/settings/services/rbac.ts';
import type { UpdateProfileDto } from '@/modules/settings/services/types';

const router = useRouter();
const currentUserId = computed(() => getUser()?.id || '');

// RBAC
const isCanRead = computed(() => isHasPermission(PROFILE_READ));

// Form state
const isLoaded = ref(false);
const submitting = ref(false);
const hasExistingAvatar = ref(false);

const {
  selectedUploadId,
  imagePreview,
  onUploadImage,
  onRemoveImage,
} = useFileUpload();

const initialValues = ref({
  name: '',
  email: '',
  phone: '',
  bio: '',
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, { message: 'Nama lengkap wajib diisi.' }),
    phone: z.string().optional(),
    bio: z.string().optional(),
  })
));

// Fetch profile
const fetchProfile = async () => {
  try {
    const response = await getProfile();
    const { data } = response?.data || {};

    if (data) {
      initialValues.value = {
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        bio: data.bio || '',
      };

      if (data.avatar) {
        hasExistingAvatar.value = true;
        imagePreview.value = data.avatar;
      }
    }
    isLoaded.value = true;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat profil',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
};

// Submit
const onFormSubmit = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

    const payload: UpdateProfileDto = {
      name: values.name,
      phone: values.phone || undefined,
      bio: values.bio || undefined,
    };

    const response = await updateProfile(payload);
    const { success } = response?.data || {};

    if (success) {
      if (selectedUploadId.value) {
        await setUserAvatar(currentUserId.value, selectedUploadId.value);
      } else if (hasExistingAvatar.value && !imagePreview.value) {
        await removeUserAvatar(currentUserId.value);
      }

      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: 'Profil berhasil diperbarui.',
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memperbarui profil',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};

// Navigation
const onCancel = () => {
  router.back();
};

onMounted(() => {
  if (!isCanRead.value) {
    router.push({ name: 'settings' });
    return;
  }
  fetchProfile();
});
</script>
