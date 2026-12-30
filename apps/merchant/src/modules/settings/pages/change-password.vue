<template>
  <div class="max-w-2xl mx-auto space-y-4">
    <div class="flex items-center gap-4">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="onCancel"
      />
      <h1 class="text-lg font-semibold">
        Ubah Kata Sandi
      </h1>
    </div>

    <Form
      v-slot="$form"
      :resolver="resolver"
      :initial-values="initialValues"
      class="w-full"
      @submit="onFormSubmit"
    >
      <UiCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">
              Keamanan kata sandi
            </h2>
            <p class="text-xs text-gray-400">
              Gunakan kombinasi minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.
            </p>
          </div>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup
            label="Kata sandi saat ini"
            variant="vertical"
            :error="$form.currentPassword?.invalid ? $form.currentPassword.error?.message : undefined"
          >
            <Password
              name="currentPassword"
              placeholder="Masukkan kata sandi saat ini"
              :feedback="false"
              toggle-mask
              fluid
            />
          </UiFormGroup>

          <UiFormGroup
            label="Kata sandi baru"
            variant="vertical"
            :error="$form.newPassword?.invalid ? $form.newPassword.error?.message : undefined"
          >
            <Password
              name="newPassword"
              placeholder="Masukkan kata sandi baru"
              :feedback="true"
              toggle-mask
              fluid
            />
          </UiFormGroup>

          <UiFormGroup
            label="Konfirmasi kata sandi baru"
            variant="vertical"
            :error="$form.confirmPassword?.invalid ? $form.confirmPassword.error?.message : undefined"
          >
            <Password
              name="confirmPassword"
              placeholder="Ulangi kata sandi baru"
              :feedback="false"
              toggle-mask
              fluid
            />
          </UiFormGroup>
        </div>
      </UiCard>

      <div class="sticky bottom-4 z-10 mt-4 flex justify-end gap-4 rounded-xl bg-white p-3 shadow-md dark:bg-dark-secondary dark:shadow-xl">
        <Button
          type="button"
          severity="secondary"
          label="Batal"
          size="medium"
          class="w-full md:w-32"
          :disabled="submitting"
          @click="onCancel"
        />
        <Button
          type="submit"
          label="Simpan Kata Sandi"
          size="medium"
          class="w-full md:w-48"
          :loading="submitting"
        />
      </div>
    </Form>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { isHasPermission } from '@/helpers/auth.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import Password from 'primevue/password';
import Button from 'primevue/button';
import { Form } from '@primevue/forms';
import { changePassword } from '@/modules/settings/services/api.ts';
import { PASSWORD_UPDATE } from '@/modules/settings/services/rbac.ts';
import type { ChangePasswordDto } from '@/modules/settings/services/types';

const router = useRouter();

// RBAC
const isCanUpdate = computed(() => isHasPermission(PASSWORD_UPDATE));

// Form state
const submitting = ref(false);
const initialValues = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
});

const resolver = ref(zodResolver(
  z.object({
    currentPassword: z.string().min(1, { message: 'Kata sandi saat ini wajib diisi.' }),
    newPassword: z.string()
      .min(8, { message: 'Kata sandi minimal 8 karakter.' })
      .regex(/[A-Z]/, { message: 'Kata sandi harus mengandung huruf besar.' })
      .regex(/[a-z]/, { message: 'Kata sandi harus mengandung huruf kecil.' })
      .regex(/\d/, { message: 'Kata sandi harus mengandung angka.' }),
    confirmPassword: z.string().min(1, { message: 'Konfirmasi kata sandi wajib diisi.' }),
  }).refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Kata sandi tidak cocok.',
    path: ['confirmPassword'],
  }).refine((data) => data.currentPassword !== data.newPassword, {
    message: 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
    path: ['newPassword'],
  })
));

// Submit
const onFormSubmit = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

    const payload: ChangePasswordDto = {
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      confirmPassword: values.confirmPassword,
    };

    const response = await changePassword(payload);
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: 'Kata sandi berhasil diubah.',
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal mengubah kata sandi',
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
  if (!isCanUpdate.value) {
    router.push({ name: 'settings' });
  }
});
</script>
