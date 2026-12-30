<template>
  <div class="w-full space-y-4">
    <!-- Outlet Hero Card (logo on the right) -->
    <div class="relative overflow-hidden rounded-2xl bg-primary dark:bg-primary-900 p-4 text-white shadow-sm">
      <div class="pointer-events-none absolute -top-10 -right-8 w-32 h-32 rounded-full bg-white/15 dark:bg-white/5" />
      <div class="relative flex items-center gap-3.5">
        <div class="min-w-0 flex-1 space-y-1.5">
          <h2 class="truncate text-base font-extrabold leading-tight">
            {{ outlet?.name || '-' }}
          </h2>
          <p class="flex items-center gap-1 text-xs text-white/85 truncate">
            <i class="pi pi-map-marker text-[10px]! shrink-0" />
            <span class="truncate">{{ outlet?.location || 'Selamat datang!' }}</span>
          </p>
          <Tag
            :value="getCustomerCatalogStatusLabel(catalogStore.sessionStatus)"
            severity="secondary"
            rounded
            class="bg-white/20! text-white! text-[10px]! font-semibold! px-2.5! py-0.5!"
          >
            <template #icon>
              <i class="pi pi-circle-fill text-[6px]! text-emerald-300" />
            </template>
          </Tag>
        </div>

        <UiLazyImage
          :src="outlet?.logo"
          :alt="outlet?.name"
          :fallback-text="outletInitial"
          class="h-14 w-14 shrink-0 rounded-2xl bg-white! text-primary shadow-sm ring-2 ring-white/25 dark:bg-white/10! dark:text-white"
          text-class="text-lg font-extrabold"
        />
      </div>
    </div>

    <!-- Primary CTA to Browse Menu -->
    <UiCard
      class="p-4! gap-0! rounded-2xl! border! border-gray-200/80! dark:border-white/10!"
      interactive
      role="button"
      tabindex="0"
      @click="goToBrowse"
      @keydown.enter.prevent="goToBrowse"
      @keydown.space.prevent="goToBrowse"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-11 h-11 shrink-0 rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
            <i class="pi pi-book text-lg!" />
          </div>
          <div class="min-w-0">
            <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50">
              {{ latestOrder ? 'Pesan Menu Tambahan' : 'Pilih Menu Sekarang' }}
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
              Jelajahi makanan &amp; minuman tersedia
            </div>
          </div>
        </div>
        <i class="pi pi-chevron-right text-xs! text-gray-400 shrink-0" />
      </div>
    </UiCard>

    <!-- Active Order Status Card -->
    <UiCard v-if="latestOrder" class="rounded-2xl! gap-3.5! border! border-gray-100! dark:border-white/5!">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <i class="pi pi-receipt text-sm! text-primary dark:text-primary-400" />
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Pesanan Anda
          </h3>
        </div>
        <Tag
          :value="getCustomerCatalogStatusLabel(latestOrder.order_status)"
          severity="warn"
          class="text-[11px]!"
        />
      </div>

      <div class="grid grid-cols-3 gap-2 rounded-xl bg-gray-50 dark:bg-dark p-3">
        <div class="min-w-0">
          <div class="text-[10px] text-gray-500 dark:text-gray-400">Meja</div>
          <div class="mt-0.5 text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ latestOrder.store_tables?.name || '-' }}
          </div>
        </div>
        <div class="min-w-0">
          <div class="text-[10px] text-gray-500 dark:text-gray-400">Item</div>
          <div class="mt-0.5 text-xs font-bold text-gray-900 dark:text-gray-50 tabular-nums">
            {{ latestOrder.transaction_items?.length || 0 }} item
          </div>
        </div>
        <div class="min-w-0 text-right">
          <div class="text-[10px] text-gray-500 dark:text-gray-400">Total</div>
          <div class="mt-0.5 text-xs font-extrabold text-primary dark:text-primary-400 tabular-nums truncate">
            {{ getCurrency(latestOrder.total_amount) }}
          </div>
        </div>
      </div>

      <Button
        label="Lihat Detail Pesanan"
        icon="pi pi-receipt"
        fluid
        @click="goToOrder"
      />
    </UiCard>

    <UiCard v-else class="rounded-2xl! border! border-gray-100! dark:border-white/5!">
      <div class="flex flex-col items-center justify-center py-6 text-center space-y-2">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-dark dark:text-gray-500">
          <i class="pi pi-receipt text-xl!" />
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-gray-50">
          Belum ada pesanan
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400 max-w-[240px]">
          Pilih menu favorit Anda untuk membuat pesanan pertama.
        </p>
        <Button
          class="mt-2!"
          label="Mulai Pesan"
          icon="pi pi-arrow-right"
          icon-pos="right"
          size="small"
          @click="goToBrowse"
        />
      </div>
    </UiCard>

    <!-- Compact Session Info -->
    <UiCard class="p-3.5! gap-0! rounded-2xl! border! border-gray-100! dark:border-white/5!">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <Avatar
            :label="customerInitial"
            shape="circle"
            class="shrink-0 bg-gray-100! text-gray-700! font-bold! text-xs! dark:bg-dark! dark:text-gray-200!"
          />
          <div class="min-w-0">
            <p class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
              {{ catalogStore.session?.customer_name || '-' }}
            </p>
            <p v-if="catalogStore.session?.customer_phone" class="text-[11px] text-gray-400 truncate">
              {{ catalogStore.session.customer_phone }}
            </p>
          </div>
        </div>
        <div class="text-right shrink-0">
          <div class="text-[10px] text-gray-400">Berlaku s/d</div>
          <div class="text-[11px] font-semibold text-gray-600 dark:text-gray-300">
            {{ formatDateTime(catalogStore.session?.expires_at) }}
          </div>
        </div>
      </div>
    </UiCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';
import { formatDateTime, getCurrency } from '@umkm-pos/ui/helpers/utils';
import { useCatalogStore } from '../stores/index.ts';
import { getCustomerCatalogStatusLabel } from '../services/status-labels.ts';

const route = useRoute();
const router = useRouter();
const catalogStore = useCatalogStore();

const outlet = computed(() => catalogStore.session?.outlets || null);
const outletInitial = computed(() => outlet.value?.name?.charAt(0)?.toUpperCase() || 'S');
const customerInitial = computed(() =>
  catalogStore.session?.customer_name?.charAt(0)?.toUpperCase() || 'C',
);
const latestOrder = computed(() => catalogStore.latestOrder);

const goToBrowse = () => {
  router.push({ name: 'customer-catalog-browse', params: { outletId: route.params.outletId } });
};

const goToOrder = () => {
  router.push({ name: 'customer-catalog-order', params: { outletId: route.params.outletId } });
};
</script>
