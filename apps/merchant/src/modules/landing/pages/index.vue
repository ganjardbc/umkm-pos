<template>
  <div class="w-full max-w-5xl mx-auto min-h-[72vh] flex items-center py-8 px-2 sm:px-4">
    <div
      class="w-full grid grid-cols-1 gap-8 lg:gap-12 items-center"
      :class="steps.length > 0 ? 'lg:grid-cols-12' : ''"
    >
      <!-- Left: Brand & Welcome Info (cardless) -->
      <div
        class="space-y-5"
        :class="steps.length > 0 ? 'lg:col-span-6 text-left' : 'max-w-xl mx-auto text-center flex flex-col items-center'"
      >
        <!-- Active Store Pill -->
        <div
          v-if="merchant?.name || outlet?.name"
          class="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-50/70 dark:bg-dark-secondary dark:border-gray-700 px-3.5 py-1 text-xs font-semibold text-gray-700 dark:text-gray-200"
        >
          <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span class="truncate max-w-[260px] sm:max-w-sm">
            {{ [merchant?.name, outlet?.name].filter(Boolean).join(' · ') }}
          </span>
        </div>

        <!-- Logo -->
        <div>
          <router-link to="/dashboard" class="inline-flex items-center transition-transform hover:scale-[1.02]">
            <img
              :src="defaultLogo"
              alt="insell.id"
              class="h-12 sm:h-14 w-auto object-contain"
            />
          </router-link>
        </div>

        <!-- Headline & Tagline -->
        <div class="space-y-2">
          <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
            Selamat datang, {{ firstName }}
          </h1>
          <p class="text-sm sm:text-base text-gray-500 dark:text-gray-400 leading-relaxed max-w-md">
            Kelola transaksi kasir, pantau stok otomatis, dan rapikan shift outlet dalam satu tempat.
          </p>
        </div>

        <!-- Feature Highlights -->
        <div
          class="flex flex-wrap items-center gap-2 pt-1"
          :class="steps.length === 0 ? 'justify-center' : ''"
        >
          <span
            v-for="item in highlights"
            :key="item.label"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-100 dark:bg-dark-secondary px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300"
          >
            <i :class="item.icon" class="text-primary dark:text-primary-400 text-xs!" />
            {{ item.label }}
          </span>
        </div>
      </div>

      <!-- Right: Onboarding Steps -->
      <div v-if="steps.length > 0" class="lg:col-span-6 space-y-3">
        <div class="flex items-center justify-between px-1">
          <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Langkah Awal
          </h2>
          <span class="text-xs text-gray-400">
            {{ steps.length }} langkah
          </span>
        </div>

        <UiCard
          v-for="(step, index) in steps"
          :key="step.to"
          class="cursor-pointer transition-all hover:shadow-md! hover:border-primary/30!"
          @click="router.push(step.to)"
        >
          <div class="flex items-center gap-4">
            <div class="w-10 h-10 shrink-0 rounded-full bg-primary-50 dark:bg-primary-900/50 text-primary dark:text-primary-400 font-bold flex items-center justify-center">
              {{ index + 1 }}
            </div>
            <div class="flex-1 min-w-0">
              <div class="font-semibold text-gray-900 dark:text-gray-50">
                {{ step.title }}
              </div>
              <div class="text-sm text-gray-500 dark:text-gray-400 truncate">
                {{ step.description }}
              </div>
            </div>
            <Button
              icon="pi pi-chevron-right"
              severity="secondary"
              variant="text"
              rounded
              size="small"
              :aria-label="step.action"
              @click.stop="router.push(step.to)"
            />
          </div>
        </UiCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import defaultLogo from '@/assets/insell-logo.png';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { getMerchant, getOutlet, getUser, isHasPermission } from '@/helpers/auth.ts';
import { CREATE as PRODUCT_CREATE } from '@/modules/product-lists/services/rbac.ts';
import { CREATE as USER_CREATE } from '@/modules/user/services/rbac.ts';
import { CREATE as TRANSACTION_CREATE } from '@/modules/cashier/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_PRODUCT } from '@/modules/product-lists/services/constants.ts';
import { PREFIX_ROUTE_PATH as PRP_USER } from '@/modules/user/services/constants.ts';
import { PREFIX_ROUTE_PATH as PRP_CASHIER } from '@/modules/cashier/services/constants.ts';

const router = useRouter();
const user = getUser();
const merchant = getMerchant();
const outlet = getOutlet();

const firstName = computed(() => {
  const name = String(user?.name || '').trim();
  return name.split(/\s+/)[0] || name || 'Pengguna';
});

const highlights = [
  { icon: 'pi pi-desktop', label: 'Kasir Cepat' },
  { icon: 'pi pi-box', label: 'Stok Otomatis' },
  { icon: 'pi pi-clock', label: 'Kontrol Shift' },
];

// Only steps the signed-in role can actually perform are listed.
const steps = computed(() => [
  {
    permission: PRODUCT_CREATE,
    title: 'Tambah produk pertama',
    description: 'Isi nama, harga, dan stok awal.',
    action: 'Tambah Produk',
    to: `${PRP_PRODUCT}/create`,
  },
  {
    permission: USER_CREATE,
    title: 'Tambah staf',
    description: 'Buat akun kasir dan atur perannya per outlet.',
    action: 'Tambah Staf',
    to: `${PRP_USER}/create`,
  },
  {
    permission: TRANSACTION_CREATE,
    title: 'Buat transaksi pertama',
    description: 'Buka kasir, pilih produk, lalu bayar.',
    action: 'Buka Kasir',
    to: PRP_CASHIER,
  },
].filter((step) => isHasPermission(step.permission)));
</script>

<style scoped></style>
