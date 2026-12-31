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
        Ubah Pengguna
      </h1>
    </div>

    <UiLoading
      v-if="!isLoaded"
      message="Memuat pengguna..."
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
                  Informasi pengguna
                </h2>
                <p class="text-xs text-gray-400">
                  Perbarui nama dan alamat email pengguna.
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
                  placeholder="Masukkan nama lengkap"
                  autofocus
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
                  placeholder="nama@domain.com"
                  fluid
                />
              </UiFormGroup>
            </div>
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
import type { FormEdit } from '@/modules/user/services/types.ts';
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { putUser, getDetailUser } from '@/modules/user/services/api.ts';
import { setUserAvatar, removeUserAvatar } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import FileUpload from 'primevue/fileupload';

const route = useRoute();
const router = useRouter();
const userID = computed(() => route.params.id as string);

const isLoaded = ref(false);
const submitting = ref(false);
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
  is_active: true,
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, { message: 'Nama wajib diisi.' }),
    email: z.string().email({ message: 'Format email tidak valid.' }),
    is_active: z.boolean(),
  })
));

const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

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
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: `${values?.name} berhasil diperbarui.`,
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memperbarui pengguna',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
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
      name: name || '',
      email: email || '',
      is_active: is_active ?? true,
    };

    if (avatar) {
      hasExistingAvatar.value = true;
      imagePreview.value = avatar;
    }

    isLoaded.value = true;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data pengguna',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
};

onMounted(() => {
  fetchDetail();
});
</script>
