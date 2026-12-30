<template>
  <div class="register-shell">
    <!-- Sticky Header with progress 1/3 -->
    <header class="shrink-0 border-b border-gray-200 dark:border-gray-700 px-6 pt-5 pb-4 space-y-3 bg-white dark:bg-dark-secondary">
      <div class="flex items-center justify-between gap-2">
        <Button
          type="button"
          icon="pi pi-chevron-left"
          severity="secondary"
          variant="text"
          rounded
          aria-label="Kembali"
          :disabled="loading"
          @click="goBack"
        />
        <a :href="baseUrl || '/'" class="w-32 flex justify-center">
          <img :src="defaultLogo" alt="insell.id" class="h-8 object-contain" />
        </a>
        <span class="w-10 text-right text-sm font-semibold text-gray-500 dark:text-gray-400">
          {{ activeStep }}/{{ STEPS.length }}
        </span>
      </div>

      <div class="grid grid-cols-3 gap-1.5">
        <div
          v-for="(stepItem, idx) in STEPS"
          :key="stepItem.title"
          class="h-1.5 rounded-full transition-colors"
          :class="idx < activeStep ? 'bg-primary' : 'bg-primary-100 dark:bg-gray-700'"
        />
      </div>

      <div>
        <h1 class="text-xl font-bold text-gray-900 dark:text-gray-50">
          {{ currentStep.title }}
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {{ currentStep.hint }}
        </p>
      </div>
    </header>

    <!-- Scrollable Form Body -->
    <form
      id="register-step-form"
      class="flex-1 overflow-y-auto px-6 py-5 space-y-4"
      @submit.prevent="onNext"
    >
      <!-- Step 1: Akun -->
      <template v-if="activeStep === 1">
        <UiFormGroup label="Nama Lengkap" variant="vertical" :error="errors.name">
          <InputText
            v-model="form.name"
            type="text"
            placeholder="Contoh: Budi Santoso"
            autocomplete="name"
            fluid
            :disabled="loading"
            @update:model-value="clearError('name')"
          />
        </UiFormGroup>

        <UiFormGroup label="Email" variant="vertical" :error="errors.email">
          <InputText
            v-model="form.email"
            type="email"
            placeholder="budi@example.com"
            autocomplete="email"
            fluid
            :disabled="loading"
            @update:model-value="clearError('email')"
          />
        </UiFormGroup>

        <UiFormGroup label="Kata Sandi" variant="vertical" :error="errors.password">
          <InputGroup>
            <InputText
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Min. 6 karakter"
              autocomplete="new-password"
              fluid
              :disabled="loading"
              @update:model-value="clearError('password')"
            />
            <InputGroupAddon>
              <Button
                type="button"
                :icon="showPassword ? 'pi pi-eye-slash' : 'pi pi-eye'"
                severity="secondary"
                variant="text"
                aria-label="Tampilkan atau sembunyikan kata sandi"
                @click="showPassword = !showPassword"
              />
            </InputGroupAddon>
          </InputGroup>
        </UiFormGroup>
      </template>

      <!-- Step 2: Toko / Merchant (slug auto-generated, hidden from screen) -->
      <template v-else-if="activeStep === 2">
        <UiFormGroup
          label="Nama Toko"
          variant="vertical"
          :error="errors.merchantName || errors.merchantSlug"
        >
          <InputText
            v-model="form.merchantName"
            type="text"
            placeholder="Contoh: Kopi Kenangan"
            fluid
            :disabled="loading"
            @update:model-value="onMerchantNameInput"
          />
        </UiFormGroup>

        <UiFormGroup label="Nomor Telepon" variant="vertical" is-optional>
          <InputText
            v-model="form.merchantPhone"
            type="tel"
            placeholder="08123456789"
            fluid
            :disabled="loading"
          />
        </UiFormGroup>

        <UiFormGroup label="Alamat" variant="vertical" is-optional>
          <Textarea
            v-model="form.merchantAddress"
            placeholder="Jl. Ahmad Yani No. 123"
            rows="3"
            fluid
            :disabled="loading"
          />
        </UiFormGroup>
      </template>

      <!-- Step 3: Outlet Pertama (slug auto-generated, hidden from screen) -->
      <template v-else>
        <UiFormGroup
          label="Nama Outlet"
          variant="vertical"
          :error="errors.outletName || errors.outletSlug"
        >
          <InputText
            v-model="form.outletName"
            type="text"
            placeholder="Contoh: Cabang Utama"
            fluid
            :disabled="loading"
            @update:model-value="onOutletNameInput"
          />
        </UiFormGroup>

        <UiFormGroup label="Lokasi" variant="vertical" is-optional>
          <Textarea
            v-model="form.outletLocation"
            placeholder="Jl. Sudirman No. 1"
            rows="3"
            fluid
            :disabled="loading"
          />
        </UiFormGroup>
      </template>
    </form>

    <!-- Sticky Bottom Footer -->
    <footer class="shrink-0 border-t border-gray-200 dark:border-gray-700 px-6 py-4 space-y-3 bg-white dark:bg-dark-secondary">
      <div
        v-if="submitError && activeStep === 3"
        class="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-300"
      >
        <i class="pi pi-exclamation-circle shrink-0" />
        <span>{{ submitError }}</span>
      </div>

      <Button
        type="submit"
        form="register-step-form"
        :label="activeStep < 3 ? 'Lanjut' : loading ? 'Memproses...' : 'Daftar'"
        fluid
        :loading="loading"
        :disabled="loading"
      />

      <div
        v-if="activeStep === 1"
        class="text-sm text-gray-500 dark:text-gray-400 text-center"
      >
        Sudah punya akun?
        <router-link to="/" class="font-semibold text-primary dark:text-primary-400 hover:underline">
          Masuk
        </router-link>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import defaultLogo from '@/assets/insell-logo.png';
import { setAuth } from '@/helpers/auth.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { postRegister } from '@/modules/auth/services/api.ts';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import { PREFIX_ROUTE_PATH as PRP_LANDING } from '@/modules/landing/services/constants';
import {
  buildRegisterPayload,
  generateSlug,
  mapRegisterApiError,
  validateMerchantStep,
  validateOutletStep,
  validateUserStep,
  type RegisterForm,
} from '@/modules/auth/helpers/register.ts';

const STEPS = [
  { title: 'Buat akun Anda', hint: 'Dipakai untuk masuk ke aplikasi.' },
  { title: 'Kenalkan toko Anda', hint: 'Nama ini tampil di struk.' },
  { title: 'Cabang pertama', hint: 'Tempat Anda berjualan. Bisa ditambah nanti.' },
] as const;

const baseUrl = import.meta.env.VITE_WEB_BASE_URL || '';
const router = useRouter();
const showPassword = ref(false);
const loading = ref(false);
const activeStep = ref<1 | 2 | 3>(1);
const submitError = ref('');

const form = reactive<RegisterForm>({
  name: '',
  email: '',
  password: '',
  merchantName: '',
  merchantSlug: '',
  merchantPhone: '',
  merchantAddress: '',
  outletName: '',
  outletSlug: '',
  outletLocation: '',
});

const errors = ref<Partial<Record<keyof RegisterForm, string>>>({});

const currentStep = computed(() => STEPS[activeStep.value - 1]);

const clearError = (field: keyof RegisterForm) => {
  if (errors.value[field]) {
    errors.value = { ...errors.value, [field]: undefined };
  }
};

const onMerchantNameInput = (val?: string) => {
  form.merchantSlug = generateSlug(val ?? '');
  errors.value = { ...errors.value, merchantName: undefined, merchantSlug: undefined };
};

const onOutletNameInput = (val?: string) => {
  form.outletSlug = generateSlug(val ?? '');
  errors.value = { ...errors.value, outletName: undefined, outletSlug: undefined };
};

const goBack = () => {
  submitError.value = '';
  if (activeStep.value === 1) {
    router.push('/');
  } else {
    activeStep.value = activeStep.value === 3 ? 2 : 1;
  }
};

const onNext = async () => {
  if (loading.value) return;

  if (activeStep.value === 1) {
    const found = validateUserStep(form);
    errors.value = found;
    if (!Object.keys(found).length) activeStep.value = 2;
    return;
  }

  if (activeStep.value === 2) {
    form.merchantSlug = generateSlug(form.merchantName);
    const found = validateMerchantStep(form);
    errors.value = found;
    if (!Object.keys(found).length) activeStep.value = 3;
    return;
  }

  form.outletSlug = generateSlug(form.outletName);
  const found = validateOutletStep(form);
  errors.value = found;
  if (Object.keys(found).length) return;

  await submitRegistration();
};

const submitRegistration = async () => {
  loading.value = true;
  submitError.value = '';

  try {
    const response = await postRegister(buildRegisterPayload(form));
    const { success, data } = response?.data || {};

    if (success) {
      setAuth(data);
      router.push(PRP_LANDING);
      showToast({
        type: 'success',
        title: 'Pendaftaran Berhasil',
        message: 'Akun Anda berhasil dibuat.',
      });
    }
  } catch (error) {
    const mapped = mapRegisterApiError(getErrorMessage(error));
    if (mapped.kind === 'merchant_name') {
      errors.value = { merchantName: mapped.message };
      activeStep.value = 2;
    } else {
      submitError.value = mapped.message;
    }
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
@import 'tailwindcss';
@import '@umkm-pos/ui/styles/themes.css';

.register-shell {
  @apply w-full h-dvh md:h-[min(680px,92dvh)] md:max-w-lg flex flex-col overflow-hidden bg-white dark:bg-dark-secondary md:rounded-2xl md:shadow-xl;
}
</style>
