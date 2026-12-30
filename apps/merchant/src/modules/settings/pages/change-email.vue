<template>
  <div class="max-w-2xl mx-auto space-y-4">
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="step === 2 ? (step = 1) : onCancel()"
        />
        <h1 class="text-lg font-semibold">
          Ubah Email
        </h1>
      </div>
      <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">
        Langkah {{ step }} dari 2
      </span>
    </div>

    <UiLoading
      v-if="!isLoaded"
      message="Memuat informasi akun..."
    />

    <!-- Step 1: Request Verification -->
    <Form
      v-else-if="step === 1"
      v-slot="$form"
      :resolver="resolverStep1"
      :initial-values="initialValuesStep1"
      class="w-full"
      @submit="onFormSubmitStep1"
    >
      <UiCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">
              Masukkan email baru
            </h2>
            <p class="text-xs text-gray-400">
              Kami akan mengirimkan 6 digit kode verifikasi ke alamat email baru Anda.
            </p>
          </div>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup label="Email saat ini" variant="vertical">
            <InputText
              :model-value="currentEmail"
              type="email"
              disabled
              fluid
            />
          </UiFormGroup>

          <UiFormGroup
            label="Email baru"
            variant="vertical"
            :error="$form.newEmail?.invalid ? $form.newEmail.error?.message : undefined"
          >
            <InputText
              name="newEmail"
              type="email"
              placeholder="nama@domain.com"
              autofocus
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
          label="Kirim Kode"
          size="medium"
          class="w-full md:w-36"
          :loading="submitting"
        />
      </div>
    </Form>

    <!-- Step 2: Verify Code -->
    <Form
      v-else
      v-slot="$form"
      :resolver="resolverStep2"
      :initial-values="initialValuesStep2"
      class="w-full"
      @submit="onFormSubmitStep2"
    >
      <UiCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">
              Verifikasi email baru
            </h2>
            <p class="text-xs text-gray-400">
              Kode verifikasi telah dikirim ke <strong class="text-gray-700 dark:text-gray-200">{{ newEmailForVerification }}</strong>.
            </p>
          </div>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup
            label="Kode verifikasi (6 digit)"
            variant="vertical"
            :error="$form.verificationCode?.invalid ? $form.verificationCode.error?.message : undefined"
          >
            <InputText
              name="verificationCode"
              type="text"
              inputmode="numeric"
              placeholder="Masukkan 6 digit kode"
              maxlength="6"
              autofocus
              fluid
            />
          </UiFormGroup>

          <div class="text-xs">
            <button
              type="button"
              :disabled="resendCountdown > 0 || resending"
              class="font-semibold text-primary dark:text-primary-400 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
              @click="requestVerificationAgain"
            >
              {{ resendCountdown > 0 ? `Kirim ulang dalam ${resendCountdown} detik` : 'Kirim ulang kode' }}
            </button>
          </div>
        </div>
      </UiCard>

      <div class="sticky bottom-4 z-10 mt-4 flex justify-end gap-4 rounded-xl bg-white p-3 shadow-md dark:bg-dark-secondary dark:shadow-xl">
        <Button
          type="button"
          severity="secondary"
          label="Kembali"
          size="medium"
          class="w-full md:w-32"
          :disabled="submitting"
          @click="step = 1"
        />
        <Button
          type="submit"
          label="Verifikasi"
          size="medium"
          class="w-full md:w-36"
          :loading="submitting"
        />
      </div>
    </Form>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { isHasPermission } from '@/helpers/auth.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import InputText from 'primevue/inputtext';
import Button from 'primevue/button';
import { Form } from '@primevue/forms';
import { getProfile, verifyEmailRequest, updateEmail } from '@/modules/settings/services/api.ts';
import { EMAIL_UPDATE } from '@/modules/settings/services/rbac.ts';
import type { ChangeEmailDto, VerifyEmailDto } from '@/modules/settings/services/types';

const router = useRouter();

// RBAC
const isCanUpdate = computed(() => isHasPermission(EMAIL_UPDATE));

// Form state
const step = ref(1);
const isLoaded = ref(false);
const submitting = ref(false);
const resending = ref(false);
const currentEmail = ref('');
const newEmailForVerification = ref('');
const resendCountdown = ref(0);
let resendTimer: ReturnType<typeof setInterval> | null = null;

const initialValuesStep1 = ref({
  newEmail: '',
});

const initialValuesStep2 = ref({
  verificationCode: '',
});

const resolverStep1 = ref(zodResolver(
  z.object({
    newEmail: z.string()
      .email({ message: 'Masukkan alamat email yang valid.' })
      .refine((email) => email !== currentEmail.value, {
        message: 'Email baru harus berbeda dari email saat ini.',
      }),
  })
));

const resolverStep2 = ref(zodResolver(
  z.object({
    verificationCode: z.string()
      .length(6, { message: 'Kode verifikasi harus 6 digit.' })
      .regex(/^\d+$/, { message: 'Kode verifikasi hanya boleh berisi angka.' }),
  })
));

// Fetch current email
const fetchCurrentEmail = async () => {
  try {
    const response = await getProfile();
    const { data } = response?.data || {};
    if (data) {
      currentEmail.value = data.email || '';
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

// Request verification
const onFormSubmitStep1 = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

    const payload: VerifyEmailDto = {
      email: values.newEmail,
    };

    const response = await verifyEmailRequest(payload);
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Kode dikirim',
        message: 'Kode verifikasi berhasil dikirim ke email baru Anda.',
      });
      newEmailForVerification.value = values.newEmail;
      step.value = 2;
      startResendCountdown();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal mengirim kode',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};

// Verify code and update email
const onFormSubmitStep2 = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (!valid || submitting.value) return;
  try {
    submitting.value = true;

    const payload: ChangeEmailDto = {
      newEmail: newEmailForVerification.value,
      verificationCode: values.verificationCode,
    };

    const response = await updateEmail(payload);
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: 'Email berhasil diperbarui.',
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memperbarui email',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};

// Resend code
const requestVerificationAgain = async () => {
  if (resending.value || resendCountdown.value > 0) return;
  try {
    resending.value = true;

    const payload: VerifyEmailDto = {
      email: newEmailForVerification.value,
    };

    const response = await verifyEmailRequest(payload);
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Kode dikirim ulang',
        message: 'Silakan periksa kotak masuk email baru Anda.',
      });
      startResendCountdown();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal mengirim ulang kode',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    resending.value = false;
  }
};

// Resend countdown
const startResendCountdown = () => {
  resendCountdown.value = 60;
  if (resendTimer) clearInterval(resendTimer);
  resendTimer = setInterval(() => {
    resendCountdown.value--;
    if (resendCountdown.value <= 0) {
      if (resendTimer) clearInterval(resendTimer);
    }
  }, 1000);
};

// Navigation
const onCancel = () => {
  router.back();
};

onMounted(() => {
  if (!isCanUpdate.value) {
    router.push({ name: 'settings' });
    return;
  }
  fetchCurrentEmail();
});

onUnmounted(() => {
  if (resendTimer) clearInterval(resendTimer);
});
</script>
