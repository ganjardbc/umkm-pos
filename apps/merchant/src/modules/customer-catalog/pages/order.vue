<template>
  <div class="w-full space-y-3.5">
    <!-- Empty order -->
    <UiCard v-if="!order" class="rounded-2xl! border! border-gray-100! dark:border-white/5!">
      <div class="flex flex-col items-center justify-center py-10 text-center space-y-2">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-dark dark:text-gray-500">
          <i class="pi pi-receipt text-xl!" />
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-gray-50">
          Belum ada pesanan
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400 max-w-[240px]">
          Pesanan yang sudah kamu buat akan tampil di sini.
        </p>
        <Button
          class="mt-2! rounded-xl!"
          label="Buat Pesanan"
          icon="pi pi-plus"
          size="small"
          @click="goToBrowse"
        />
      </div>
    </UiCard>

    <template v-else>
      <!-- Status hero card -->
      <UiCard class="p-5! gap-3! rounded-2xl! border! border-gray-100! dark:border-white/5! text-center">
        <div
          class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
          :class="statusVisual.bgClass"
        >
          <i :class="[statusVisual.icon, statusVisual.iconClass]" class="text-2xl!" />
        </div>

        <div class="space-y-1.5">
          <Tag
            :value="getCustomerCatalogStatusLabel(order.order_status)"
            :severity="statusVisual.severity"
            rounded
            class="px-3! py-1! text-xs! font-bold!"
          />
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ statusVisual.hint }}
          </p>
        </div>

        <div class="mx-auto rounded-xl bg-gray-50 px-3.5 py-2 dark:bg-white/5">
          <p class="font-mono text-sm font-extrabold tracking-wider text-gray-900 dark:text-gray-50">
            #{{ shortOrderId }}
          </p>
          <p class="mt-0.5 break-all font-mono text-[10px] text-gray-400 dark:text-gray-500">
            {{ order.id }}
          </p>
        </div>
      </UiCard>

      <!-- Order metadata -->
      <UiCard class="p-4! gap-3! rounded-2xl! border! border-gray-100! dark:border-white/5!">
        <div class="grid grid-cols-2 gap-3">
          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200">
              <i class="pi pi-map-marker text-xs!" />
            </div>
            <div class="min-w-0">
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Meja</p>
              <p class="truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                {{ order.store_tables?.name || '-' }}
              </p>
            </div>
          </div>

          <div class="flex items-start gap-2.5">
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200">
              <i class="pi pi-user text-xs!" />
            </div>
            <div class="min-w-0">
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Pelanggan</p>
              <p class="truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                {{ order.customer_name_snapshot || '-' }}
              </p>
            </div>
          </div>
        </div>

        <Divider class="my-0!" />

        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300">
            <i class="pi pi-clock text-xs!" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] text-gray-500 dark:text-gray-400">Waktu Pemesanan</p>
            <p class="truncate text-xs font-semibold text-gray-900 dark:text-gray-100">
              {{ formatDateTime(order.ordered_at || order.created_at) }}
            </p>
          </div>
        </div>
      </UiCard>

      <!-- Receipt item list -->
      <UiCard class="p-4! gap-3! rounded-2xl! border! border-gray-100! dark:border-white/5!">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">
            Rincian Pesanan
          </h2>
          <Tag
            :value="`${totalQty} item`"
            severity="secondary"
            rounded
            class="text-[11px]! font-semibold! tabular-nums"
          />
        </div>

        <div
          v-if="!order.transaction_items?.length"
          class="py-6 text-center text-xs text-gray-500 dark:text-gray-400"
        >
          Tidak ada item dalam pesanan ini.
        </div>

        <div v-else class="divide-y divide-gray-100 dark:divide-white/5">
          <div
            v-for="(item, index) in order.transaction_items"
            :key="item.id || index"
            class="flex items-start gap-2.5 py-3 first:pt-1 last:pb-1"
          >
            <Badge
              :value="`${item.qty}×`"
              severity="secondary"
              class="min-w-7! h-7! rounded-lg! flex! items-center! justify-center! shrink-0 tabular-nums"
            />

            <div class="min-w-0 flex-1 space-y-1">
              <p class="text-sm font-semibold leading-snug text-gray-900 dark:text-gray-50">
                {{ item.product_name_snapshot }}
              </p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                {{ getCurrency(item.price_snapshot) }} / item
              </p>
              <Message
                v-if="item.customer_note"
                severity="secondary"
                :closable="false"
                size="small"
                class="mt-1! inline-flex! w-fit! max-w-full! text-[11px]! italic"
              >
                "{{ item.customer_note }}"
              </Message>
            </div>

            <p class="shrink-0 text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums">
              {{ getCurrency(item.subtotal) }}
            </p>
          </div>
        </div>

        <Divider type="dashed" class="my-0!" />

        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-gray-900 dark:text-gray-50">
            Total Pembayaran
          </span>
          <span class="text-lg font-extrabold text-primary dark:text-primary-400 tabular-nums">
            {{ getCurrency(order.total_amount) }}
          </span>
        </div>
      </UiCard>

      <!-- Bottom actions -->
      <div class="space-y-2 pt-1">
        <Button
          label="Pesan Lagi"
          icon="pi pi-plus"
          class="w-full rounded-xl! py-3! font-bold!"
          @click="goToBrowse"
        />
        <Button
          label="Kembali ke Beranda"
          icon="pi pi-home"
          severity="secondary"
          variant="outlined"
          class="w-full rounded-xl! py-2.5! font-semibold!"
          @click="goToHome"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatDateTime, getCurrency, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { useCatalogStore } from '../stores/index.ts';
import { getCatalogOrder } from '../services/api.ts';
import { getCustomerCatalogStatusLabel } from '../services/status-labels.ts';

const route = useRoute();
const router = useRouter();
const outletId = route.params.outletId as string;
const catalogStore = useCatalogStore();

const order = computed(() => catalogStore.latestOrder);

const shortOrderId = computed(() => {
  const id = String(order.value?.id || '');
  return id ? id.replace(/-/g, '').slice(0, 8).toUpperCase() : '-';
});

const totalQty = computed(() => {
  const items = order.value?.transaction_items || [];
  return items.reduce((sum: number, item: any) => sum + Number(item.qty || 0), 0);
});

const statusVisual = computed(() => {
  const status = String(order.value?.order_status || '');
  if (['selesai', 'sampai'].includes(status)) {
    return {
      icon: 'pi pi-check-circle',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
      iconClass: 'text-emerald-600 dark:text-emerald-400',
      severity: 'success' as const,
      hint: status === 'selesai' ? 'Terima kasih! Pesananmu sudah selesai.' : 'Pesananmu sudah sampai di meja.',
    };
  }
  if (['diterima', 'diproses'].includes(status)) {
    return {
      icon: 'pi pi-sync pi-spin',
      bgClass: 'bg-sky-50 dark:bg-sky-950/50',
      iconClass: 'text-sky-600 dark:text-sky-400',
      severity: 'info' as const,
      hint: status === 'diproses' ? 'Pesananmu sedang disiapkan oleh dapur.' : 'Pesananmu sudah diterima kasir.',
    };
  }
  return {
    icon: 'pi pi-clock',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
    iconClass: 'text-amber-600 dark:text-amber-400',
    severity: 'warn' as const,
    hint: 'Tunggu sebentar ya, pesanan menunggu konfirmasi kasir.',
  };
});

const goToBrowse = () => {
  router.push({ name: 'customer-catalog-browse', params: { outletId } });
};

const goToHome = () => {
  router.push({ name: 'customer-catalog-home', params: { outletId } });
};

onMounted(async () => {
  try {
    if (!catalogStore.latestOrder) {
      await catalogStore.loadSession();
    }

    if (catalogStore.latestOrder?.id) {
      const response = await getCatalogOrder(catalogStore.latestOrder.id);
      catalogStore.latestOrder = response.data?.data || catalogStore.latestOrder;
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat pesanan.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
});
</script>
