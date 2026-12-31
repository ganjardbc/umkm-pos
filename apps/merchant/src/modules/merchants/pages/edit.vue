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
        Ubah Merchant
      </h1>
    </div>

    <UiLoading
      v-if="!isLoaded"
      message="Memuat merchant..."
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
                  Informasi merchant
                </h2>
                <p class="text-xs text-gray-400">
                  Nama usaha yang tampil di dashboard, struk, dan halaman pelanggan.
                </p>
              </div>
            </template>

            <div class="space-y-4">
              <UiFormGroup
                label="Nama merchant"
                variant="vertical"
                :error="$form.name?.invalid ? $form.name.error?.message : undefined"
              >
                <InputText
                  name="name"
                  type="text"
                  placeholder="Contoh: Kopi Nusantara"
                  autofocus
                  fluid
                />
              </UiFormGroup>
            </div>
          </UiCard>

          <UiCard>
            <template #header>
              <div>
                <h2 class="text-base font-semibold">
                  Kontak & lokasi
                </h2>
                <p class="text-xs text-gray-400">
                  Nomor telepon dan alamat utama usaha Anda.
                </p>
              </div>
            </template>

            <div class="space-y-4">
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

              <UiFormGroup
                label="Alamat"
                variant="vertical"
                :error="$form.address?.invalid ? $form.address.error?.message : undefined"
              >
                <Textarea
                  name="address"
                  placeholder="Masukkan alamat lengkap usaha"
                  rows="3"
                  fluid
                />
              </UiFormGroup>
            </div>
          </UiCard>
        </div>

        <!-- Side column -->
        <div class="space-y-4 lg:sticky lg:top-4">
          <UiCard>
            <template #header>
              <h2 class="text-base font-semibold">
                Logo merchant
              </h2>
            </template>

            <div class="aspect-square w-full overflow-hidden rounded-xl border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center bg-gray-50 dark:bg-dark">
              <img
                v-if="imagePreview"
                :src="imagePreview"
                alt="Pratinjau logo merchant"
                class="h-full w-full object-cover"
              >
              <div
                v-else
                class="flex flex-col items-center gap-2 text-gray-400"
              >
                <i class="pi pi-shop text-4xl!" />
                <span class="text-xs">Belum ada logo</span>
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <FileUpload
                mode="basic"
                accept="image/*"
                :choose-label="imagePreview ? 'Ganti logo' : 'Pilih logo'"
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
                label="Hapus logo"
                icon="pi pi-trash"
                @click="onRemoveImage"
              />
              <p class="text-xs text-gray-400">
                JPG, PNG, atau WebP, maksimal 5 MB. Logo persegi paling pas untuk tampilan usaha.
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
import type { FormEdit } from '@/modules/merchants/services/types.ts';
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getMerchant } from '@/helpers/auth.ts';
import { putMerchants, getDetailMerchants } from '@/modules/merchants/services/api.ts';
import { setMerchantImage, removeMerchantImage } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import FileUpload from 'primevue/fileupload';

const router = useRouter();

// The logged-in user's own merchant; the API rejects any other merchant id.
const merchantID = computed(() => getMerchant()?.id as string);

const isLoaded = ref(false);
const submitting = ref(false);
const hasExistingLogo = ref(false);

const {
  selectedUploadId,
  imagePreview,
  onUploadImage,
  onRemoveImage,
} = useFileUpload();

const initialValues = ref<FormEdit>({
  name: '',
  phone: '',
  address: '',
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, { message: 'Nama merchant wajib diisi.' }),
    phone: z.string().min(1, { message: 'Nomor telepon wajib diisi.' }),
    address: z.string().min(1, { message: 'Alamat wajib diisi.' }),
  })
));

const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

    const payload = {
      name: values?.name,
      phone: values?.phone,
      address: values?.address,
    };
    const response = await putMerchants(merchantID.value, payload);
    const { success } = response?.data || {};

    if (success) {
      if (selectedUploadId.value) {
        await setMerchantImage(merchantID.value, selectedUploadId.value);
      } else if (hasExistingLogo.value && !imagePreview.value) {
        await removeMerchantImage(merchantID.value);
      }
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: 'Merchant berhasil diperbarui.',
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memperbarui merchant',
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
    const response = await getDetailMerchants(merchantID.value);
    const { data } = response?.data || {};
    const { name, phone, address, logo } = data || {};

    initialValues.value = {
      name: name || '',
      phone: phone || '',
      address: address || '',
    };

    if (logo) {
      hasExistingLogo.value = true;
      imagePreview.value = logo;
    }

    isLoaded.value = true;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data merchant',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
};

onMounted(() => {
  fetchDetail();
});
</script>
