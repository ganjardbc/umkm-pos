<template>
  <div class="min-h-dvh w-full flex flex-col bg-gray-50 dark:bg-dark">
    <!-- Hero Header -->
    <div class="relative overflow-hidden bg-primary dark:bg-primary-900 px-6 pt-12 pb-16 text-white">
      <div class="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-white/15 dark:bg-white/5" />
      <div class="pointer-events-none absolute -bottom-10 -left-8 w-32 h-32 rounded-full bg-white/10 dark:bg-white/5" />

      <div class="relative space-y-3 text-center">
        <div class="mx-auto w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center ring-4 ring-white/10">
          <i class="pi pi-qrcode text-2xl!" />
        </div>
        <div class="space-y-1">
          <p class="text-[11px] font-bold uppercase tracking-[0.28em] text-white/85">
            Self Order Menu
          </p>
          <h1 class="text-2xl font-extrabold tracking-tight">
            Pesan langsung dari HP
          </h1>
          <p class="text-xs leading-relaxed text-white/85 max-w-xs mx-auto">
            Masukkan kode rahasia outlet dan nama Anda untuk mulai melihat menu &amp; memesan.
          </p>
        </div>
      </div>
    </div>

    <!-- Form Card overlapping hero -->
    <div class="flex-1 px-4 -mt-8 pb-8 relative z-10">
      <UiCard class="p-5! rounded-2xl! gap-5!">
        <form class="space-y-4" @submit.prevent="submit">
          <div class="space-y-1.5">
            <label for="secret_code" class="block text-sm font-semibold text-gray-800 dark:text-gray-100">
              Kode Rahasia Outlet
            </label>
            <InputText
              id="secret_code"
              v-model="form.secret_code"
              placeholder="Contoh: DEMO123"
              autocomplete="off"
              class="font-mono tracking-wider uppercase"
              fluid
              :disabled="submitting"
            />
            <Message severity="secondary" variant="simple" size="small">
              Kode tertera di meja atau papan QR outlet.
            </Message>
          </div>

          <Divider class="my-1!" />

          <div class="space-y-1.5">
            <label for="customer_name" class="block text-sm font-semibold text-gray-800 dark:text-gray-100">
              Nama Anda
            </label>
            <InputText
              id="customer_name"
              v-model="form.customer_name"
              placeholder="Contoh: Budi"
              autocomplete="name"
              fluid
              :disabled="submitting"
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label for="customer_phone" class="block text-sm font-semibold text-gray-800 dark:text-gray-100">
                No. WhatsApp / HP
              </label>
              <Tag value="Opsional" severity="secondary" class="text-[10px]! px-2! py-0.5!" />
            </div>
            <InputText
              id="customer_phone"
              v-model="form.customer_phone"
              type="tel"
              inputmode="tel"
              placeholder="08xxxxxxxxxx"
              autocomplete="tel"
              fluid
              :disabled="submitting"
            />
          </div>

          <Button
            label="Lihat Menu"
            type="submit"
            icon="pi pi-arrow-right"
            icon-pos="right"
            class="mt-2"
            fluid
            :loading="submitting"
            :disabled="!canSubmit"
          />
        </form>
      </UiCard>

      <p class="mt-5 text-center text-[11px] text-gray-400 dark:text-gray-500">
        Pesanan dikirim langsung ke kasir outlet.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { startCustomerSession } from '../services/api.ts';
import { setCustomerSession } from '@/helpers/customer-session.ts';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

const route = useRoute();
const router = useRouter();
const submitting = ref(false);

const form = reactive({
  outlet_id: route.params.outletId as string,
  secret_code: '',
  customer_name: '',
  customer_phone: '',
});

const canSubmit = computed(() =>
  Boolean(form.secret_code.trim()) && Boolean(form.customer_name.trim()),
);

const submit = async () => {
  if (!canSubmit.value || submitting.value) return;
  submitting.value = true;
  try {
    const response = await startCustomerSession({
      ...form,
      secret_code: form.secret_code.trim(),
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone.trim(),
    });
    const { data } = response.data || {};
    setCustomerSession(data);
    router.push({
      name: 'customer-catalog-home',
      params: { outletId: form.outlet_id },
    });
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memulai sesi.',
      message: getErrorMessage(error) || 'Periksa kembali kode akses outlet.',
    });
  } finally {
    submitting.value = false;
  }
};
</script>
