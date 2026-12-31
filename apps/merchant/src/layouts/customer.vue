<template>
  <div class="customer-shell">
    <div class="customer-shell__frame">
      <template v-if="isStartRoute">
        <router-view />
      </template>

      <template v-else>
        <!-- Sticky frosted mobile header -->
        <header class="sticky top-0 z-20 h-14 border-b border-gray-200/80 bg-white/90 backdrop-blur-md dark:border-white/10 dark:bg-[#18181b]/90">
          <div class="flex h-full items-center justify-between gap-2.5 px-3.5">
            <template v-if="!isHomeRoute">
              <div class="flex min-w-0 items-center gap-2">
                <Button
                  severity="secondary"
                  text
                  rounded
                  icon="pi pi-arrow-left"
                  size="small"
                  aria-label="Kembali"
                  @click="goBack"
                />
                <h1 class="truncate text-base font-extrabold text-gray-900 dark:text-gray-50">
                  {{ pageTitle }}
                </h1>
              </div>
            </template>

            <template v-else>
              <div class="flex min-w-0 items-center gap-2.5">
                <UiLazyImage
                  :src="outlet?.logo"
                  :alt="outlet?.name"
                  :fallback-text="outletInitial"
                  class="h-9 w-9 shrink-0 rounded-xl bg-primary-50! text-primary dark:bg-primary-900! dark:text-primary-200"
                  text-class="text-xs font-extrabold"
                />
                <div class="min-w-0">
                  <p class="truncate text-sm font-extrabold text-gray-900 dark:text-gray-50 leading-tight">
                    {{ outlet?.name || 'Menu Pelanggan' }}
                  </p>
                  <p class="truncate text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
                    Halo, {{ customerFirstName }}
                  </p>
                </div>
              </div>
            </template>

            <div class="flex items-center gap-1.5 shrink-0">
              <Button
                severity="secondary"
                text
                rounded
                icon="pi pi-sign-out"
                size="small"
                aria-label="Keluar dari sesi"
                title="Keluar dari sesi"
                @click="confirmExit"
              />
            </div>
          </div>
        </header>

        <main class="flex-1 px-4 py-4" :class="contentPaddingClass">
          <Message
            v-if="showCashierClosedMessage"
            severity="warn"
            icon="pi pi-info-circle"
            :closable="false"
            class="mb-4 text-xs!"
          >
            Kasir belum dibuka. Anda tetap bisa melihat menu, namun belum bisa memesan.
          </Message>
          <router-view />
        </main>

        <CustomerCartFooter
          v-if="showCartFooter && catalogStore.cartItems.length > 0"
          :items="catalogStore.cartItems"
          :total="catalogStore.cartTotal"
          :disabled="!catalogStore.isCashierOpen"
          @open="goTo('customer-catalog-cart')"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { useCatalogStore } from '@/modules/customer-catalog/stores/index.ts';
import CustomerCartFooter from '@/modules/customer-catalog/components/CustomerCartFooter.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';

const route = useRoute();
const router = useRouter();
const catalogStore = useCatalogStore();
let pollTimer: number | undefined;

const isStartRoute = computed(() => route.name === 'customer-catalog-start');
const isHomeRoute = computed(() => route.name === 'customer-catalog-home');
const outlet = computed(() => catalogStore.session?.outlets || null);
const outletInitial = computed(() => outlet.value?.name?.charAt(0)?.toUpperCase() || 'S');
const customerFirstName = computed(() => {
  const full = String(catalogStore.session?.customer_name || 'Tamu').trim();
  return full.split(/\s+/)[0] || 'Tamu';
});
const showCartFooter = computed(() =>
  ['customer-catalog-home', 'customer-catalog-browse'].includes(String(route.name)),
);
const showCashierClosedMessage = computed(() =>
  Boolean(catalogStore.cashierStatus) && !catalogStore.cashierStatusLoading && !catalogStore.isCashierOpen,
);
const pageTitle = computed(() => {
  const titles: Record<string, string> = {
    'customer-catalog-browse': 'Pilih Menu',
    'customer-catalog-cart': 'Keranjang',
    'customer-catalog-order': 'Detail Pesanan',
  };
  return titles[String(route.name)] || 'Menu Pelanggan';
});
const contentPaddingClass = computed(() => {
  if (showCartFooter.value && catalogStore.cartItems.length > 0) return 'pb-24';
  if (route.name === 'customer-catalog-cart') return 'pb-24';
  return 'pb-6';
});

const goTo = (name: string) => {
  router.push({ name, params: { outletId: route.params.outletId } });
};

const goBack = () => {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  goTo('customer-catalog-home');
};

const confirmExit = () => {
  showConfirm({
    header: 'Keluar dari sesi?',
    message: 'Keranjang yang belum dipesan akan dikosongkan.',
    rejectLabel: 'Batal',
    acceptLabel: 'Keluar',
    type: 'warn',
    accept: resetToStart,
  });
};

const resetToStart = () => {
  if (pollTimer) {
    window.clearInterval(pollTimer);
    pollTimer = undefined;
  }
  const outletId = route.params.outletId;
  catalogStore.resetSession();
  router.replace({ name: 'customer-catalog-start', params: { outletId } });
};

const initializeSession = async () => {
  if (isStartRoute.value) return;
  if (pollTimer) return;

  if (!catalogStore.hydrateSession()) {
    resetToStart();
    return;
  }

  try {
    await catalogStore.loadSession();
    await catalogStore.refreshCashierStatus(route.params.outletId as string);
    pollTimer = window.setInterval(async () => {
      try {
        const data = await catalogStore.pollSessionStatus();
        if (['closed', 'expired'].includes(data.session_status)) {
          resetToStart();
        }
      } catch (_error) {
        resetToStart();
      }
    }, 8000);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat sesi.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
    resetToStart();
  }
};

onMounted(initializeSession);

watch(isStartRoute, (isStart) => {
  if (!isStart) initializeSession();
});

onBeforeUnmount(() => {
  if (pollTimer) window.clearInterval(pollTimer);
});
</script>

<style scoped>
.customer-shell {
  min-height: 100dvh;
  width: 100%;
  background-color: #f3f4f6;
}

:where(.dark, .dark *) .customer-shell {
  background-color: #09090b;
}

.customer-shell__frame {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  width: 100%;
  max-width: 440px;
  margin-left: auto;
  margin-right: auto;
  background-color: #f9fafb;
  color: #0f172a;
}

:where(.dark, .dark *) .customer-shell__frame {
  background-color: var(--dark-default, #0e0e0f);
  color: #f8fafc;
}

@media (min-width: 441px) {
  .customer-shell__frame {
    box-shadow: 0 0 0 1px rgb(15 23 42 / 0.06), 0 16px 40px rgb(15 23 42 / 0.08);
  }
}
</style>
