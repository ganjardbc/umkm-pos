<template>
  <UiCard class="login-page">
    <a :href="baseUrl" class="w-44">
      <Image :src="defaultLogo" alt="Image" />
    </a>

    <Form
      v-slot="$form"
      :resolver="resolver"
      :initialValues="initialValues"
      @submit="onFormSubmit"
      class="flex flex-col gap-4 w-full pt-2"
    >
      <UiFormGroup label="Email" variant="vertical">
        <InputText
          name="email"
          type="email"
          placeholder=""
          fluid
          :disabled="loading"
        />
        <Message
          v-if="$form.email?.invalid"
          severity="error"
          size="small"
          variant="simple"
        >
          {{ $form.email.error?.message }}
        </Message>
      </UiFormGroup>
      <UiFormGroup label="Kata Sandi" variant="vertical">
        <InputGroup>
          <InputText
            name="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder=""
            fluid
            :disabled="loading"
          />
          <InputGroupAddon>
            <Button
              :icon="showPassword ? 'pi pi-eye-slash' : 'pi pi-eye'"
              severity="secondary"
              variant="text"
              class="w-full"
              @click="showPassword = !showPassword"
            />
          </InputGroupAddon>
        </InputGroup>
        <Message
          v-if="$form.password?.invalid"
          severity="error"
          size="small"
          variant="simple"
        >
          {{ $form.password.error?.message }}
        </Message>
      </UiFormGroup>
      <div class="w-full flex">
        <Button
          type="submit"
          severity="primary"
          label="Masuk"
          class="w-full"
          :loading="loading"
        />
      </div>

      <div class="text-base text-gray-500 dark:text-gray-400 text-center">
        Belum punya akun?
        <router-link to="/register" class="text-base text-primary dark:text-primary-400 hover:underline">
          Daftar
        </router-link>
      </div>

      <div class="text-xs text-center text-gray-400 dark:text-gray-500">
        Versi 1.0.0
      </div>
    </Form>
  </UiCard>
</template>

<script lang="ts" setup>
import type { LoginPayload } from '@/modules/auth/services/types.ts';

import { ref } from 'vue';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { useRouter } from 'vue-router';
import { z } from 'zod';

import defaultLogo from '@/assets/insell-logo.png';

import { setAuth } from '@/helpers/auth.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { postLogin } from '@/modules/auth/services/api.ts';

import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

import { PREFIX_ROUTE_PATH as PRP_LANDING } from '@/modules/landing/services/constants';

const baseUrl = import.meta.env.VITE_WEB_BASE_URL || '';
const router = useRouter();
const initialValues = ref({
  email: '',
  password: ''
});
const showPassword = ref(false);
const loading = ref(false);

const resolver = ref(zodResolver(
  z.object({
    email: z.string().email({ message: 'Masukkan alamat email yang valid.' }).min(1, { message: 'Email wajib diisi.' }),
    password: z.string().min(1, { message: 'Kata sandi wajib diisi.' })
  })
));

const onFormSubmit = async ({ valid, values }: { valid: boolean; values: any }) => {
  if (valid) {
    loading.value = true;

    try {
      const payload: LoginPayload = {
        email: values.email,
        password: values.password,
      };
      const response = await postLogin(payload);
      const { success, data} = response?.data;


      if (success) {
        setAuth(data);

        router.push(PRP_LANDING);
        showToast({
          type: 'success',
          title: 'Berhasil Masuk',
        });
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Gagal Masuk.',
        message: getErrorMessage(error) || 'Terjadi kesalahan.',
      });
    } finally {
      loading.value = false;
    }
  }
};
</script>
<style scoped>
@import 'tailwindcss';
@import '@umkm-pos/ui/styles/themes.css';

.login-page {
  @apply relative w-100 flex flex-col items-center justify-center m-4 py-8;
}
</style>
