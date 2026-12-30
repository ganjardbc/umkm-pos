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
      <h1 class="text-lg font-semibold text-red-600 dark:text-red-400">
        Nonaktifkan Akun
      </h1>
    </div>

    <Form
      v-slot="$form"
      :resolver="resolver"
      :initial-values="initialValues"
      class="w-full"
      @submit="onFormSubmit"
    >
      <div class="space-y-4">
        <div class="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
          <i class="pi pi-exclamation-triangle text-base! mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
          <div class="space-y-1">
            <div class="font-semibold">
              Tindakan permanen
            </div>
            <p class="text-xs leading-relaxed text-red-700 dark:text-red-300">
              Akun Anda akan langsung dinonaktifkan dan tidak dapat digunakan lagi untuk masuk. Seluruh data akun akan dihapus secara permanen setelah 30 hari.
            </p>
          </div>
        </div>

        <UiCard>
          <template #header>
            <div>
              <h2 class="text-base font-semibold">
                Konfirmasi penonaktifan
              </h2>
              <p class="text-xs text-gray-400">
                Masukkan kata sandi Anda untuk memastikan permintaan ini berasal dari pemilik akun.
              </p>
            </div>
          </template>

          <div class="w-full space-y-4">
            <UiFormGroup
              label="Kata sandi"
              variant="vertical"
              :error="$form.password?.invalid ? $form.password.error?.message : undefined"
            >
              <Password
                name="password"
                placeholder="Masukkan kata sandi untuk konfirmasi"
                :feedback="false"
                toggle-mask
                fluid
              />
            </UiFormGroup>

            <UiFormGroup label="Alasan penonaktifan (opsional)" variant="vertical">
              <Textarea
                name="reason"
                placeholder="Ceritakan alasan Anda menonaktifkan akun"
                rows="3"
                fluid
              />
            </UiFormGroup>

            <UiFormGroup
              variant="vertical"
              :error="$form.confirmDeactivation?.invalid ? $form.confirmDeactivation.error?.message : undefined"
            >
              <UiSwitchCard
                name="confirmDeactivation"
                title="Saya mengerti tindakan ini permanen"
                description="Akses akun akan ditutup dan tidak dapat dibatalkan."
              />
            </UiFormGroup>
          </div>
        </UiCard>
      </div>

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
          severity="danger"
          label="Nonaktifkan Akun"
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
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';
import Password from 'primevue/password';
import Textarea from 'primevue/textarea';
import Button from 'primevue/button';
import { Form } from '@primevue/forms';
import { deactivateAccount } from '@/modules/settings/services/api.ts';
import { ACCOUNT_DEACTIVATE } from '@/modules/settings/services/rbac.ts';
import type { DeactivateAccountDto } from '@/modules/settings/services/types';

const router = useRouter();

// RBAC
const isCanDeactivate = computed(() => isHasPermission(ACCOUNT_DEACTIVATE));

// Form state
const submitting = ref(false);
const initialValues = ref({
  confirmDeactivation: false,
  password: '',
  reason: '',
});

const resolver = ref(zodResolver(
  z.object({
    confirmDeactivation: z.boolean().refine((val) => val === true, {
      message: 'Anda harus mengonfirmasi untuk menonaktifkan akun Anda.',
    }),
    password: z.string().min(1, { message: 'Kata sandi wajib diisi untuk konfirmasi.' }),
    reason: z.string().optional(),
  })
));

// Submit
const onFormSubmit = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (!valid || submitting.value) return;
  showConfirm({
    header: 'Nonaktifkan Akun?',
    message: 'Apakah Anda benar-benar yakin? Tindakan ini tidak dapat dibatalkan.',
    rejectLabel: 'Batal',
    acceptLabel: 'Ya, Nonaktifkan',
    type: 'warn',
    accept: () => {
      submitDeactivation(values);
    },
  });
};

// Submit deactivation
const submitDeactivation = async (values: any) => {
  try {
    submitting.value = true;

    const payload: DeactivateAccountDto = {
      password: values.password,
      reason: values.reason || undefined,
    };

    const response = await deactivateAccount(payload);
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Akun Dinonaktifkan',
        message: 'Akun Anda telah dinonaktifkan. Anda akan dialihkan keluar.',
      });
      setTimeout(() => {
        router.push({ name: 'login' });
      }, 2000);
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menonaktifkan akun',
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
  if (!isCanDeactivate.value) {
    router.push({ name: 'settings' });
  }
});
</script>
