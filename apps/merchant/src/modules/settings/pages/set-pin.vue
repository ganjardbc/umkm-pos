<template>
  <div class="max-w-2xl mx-auto space-y-4">
    <div class="flex items-center gap-4">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.back()"
      />
      <h1 class="text-lg font-semibold">
        PIN Persetujuan
      </h1>
    </div>

    <form
      class="w-full"
      @submit.prevent="onSubmit"
    >
      <UiCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">
              Atur PIN 6 digit
            </h2>
            <p class="text-xs text-gray-400">
              Dipakai manager atau owner untuk menyetujui pembatalan transaksi. Menyimpan PIN baru akan menggantikan PIN lama.
            </p>
          </div>
        </template>

        <div class="w-full space-y-4">
          <UiFormGroup label="Kata sandi saat ini" variant="vertical">
            <Password
              v-model="currentPassword"
              placeholder="Masukkan kata sandi saat ini"
              :feedback="false"
              toggle-mask
              fluid
            />
          </UiFormGroup>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <UiFormGroup
              label="PIN baru (6 digit)"
              variant="vertical"
              :error="pin && !/^\d{6}$/.test(pin) ? 'PIN harus berupa 6 digit angka.' : undefined"
            >
              <InputText
                v-model="pin"
                type="password"
                inputmode="numeric"
                maxlength="6"
                autocomplete="off"
                placeholder="••••••"
                fluid
              />
            </UiFormGroup>

            <UiFormGroup
              label="Konfirmasi PIN"
              variant="vertical"
              :error="confirmPin && pin !== confirmPin ? 'PIN tidak cocok.' : undefined"
            >
              <InputText
                v-model="confirmPin"
                type="password"
                inputmode="numeric"
                maxlength="6"
                autocomplete="off"
                placeholder="••••••"
                fluid
              />
            </UiFormGroup>
          </div>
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
          @click="router.back()"
        />
        <Button
          type="submit"
          label="Simpan PIN"
          size="medium"
          class="w-full md:w-44"
          :disabled="!isValid"
          :loading="submitting"
        />
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import Password from 'primevue/password';
import { setApprovalPin } from '@/modules/settings/services/api.ts';

const router = useRouter();

const currentPassword = ref('');
const pin = ref('');
const confirmPin = ref('');
const submitting = ref(false);

const isValid = computed(
  () => currentPassword.value !== '' && /^\d{6}$/.test(pin.value) && pin.value === confirmPin.value,
);

const onSubmit = async () => {
  if (!isValid.value || submitting.value) return;
  try {
    submitting.value = true;
    const response = await setApprovalPin({
      currentPassword: currentPassword.value,
      pin: pin.value,
    });
    if (response?.data?.success) {
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        message: 'PIN persetujuan berhasil disimpan.',
      });
      router.back();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menyimpan PIN',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    submitting.value = false;
  }
};
</script>
