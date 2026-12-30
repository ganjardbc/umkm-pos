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
            Edit Merchant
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
            label="Nomor Telepon"
            variant="vertical"
            :error="$form.phone?.invalid ? $form.phone.error?.message : undefined"
          >
            <InputText
              name="phone"
              type="text"
              placeholder=""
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
              placeholder=""
              fluid
            />
          </UiFormGroup>
          <UiFileUpload
            :previewUrl="imagePreview"
            @select="onUploadImage"
            @remove="onRemoveImage"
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
import type { FormEdit } from '@/modules/merchants/services/types.ts';
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { getMerchant } from '@/helpers/auth.ts';
import { putMerchants, getDetailMerchants } from '@/modules/merchants/services/api.ts';
import { setMerchantImage, removeMerchantImage } from '@/services/uploads';
import { useFileUpload } from '@umkm-pos/ui/composables/useFileUpload';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';

const router = useRouter();

// The logged-in user's own merchant; the API rejects any other merchant id.
const merchantID = computed(() => getMerchant()?.id as string);

const isLoaded = ref(false);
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
  address: ''
});

const resolver = ref(zodResolver(
  z.object({
    name: z.string().min(1, { message: 'Nama wajib diisi.' }),
    phone: z.string().min(1, { message: 'Nomor telepon wajib diisi.' }),
    address: z.string().min(1, { message: 'Alamat wajib diisi.' })
  })
));

const onFormSubmit = async (event: any) => {
  const { valid, values } = event as { valid: boolean; values: any };
  if (valid) {
    try {
      showLoading();

      const payload = {
        name: values?.name,
        phone: values?.phone,
        address: values?.address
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
          title: 'Berhasil',
          message: 'Merchant berhasil diperbarui.',
        });
        router.back();
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Gagal Memperbarui Merchant.',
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
    const response = await getDetailMerchants(merchantID.value);
    const { data } = response?.data || {};
    const { name, phone, address, logo } = data || {};

    initialValues.value = {
      name,
      phone,
      address
    };

    if (logo) {
      hasExistingLogo.value = true
      imagePreview.value = logo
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
