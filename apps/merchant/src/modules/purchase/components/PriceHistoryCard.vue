<template>
  <UiCard v-if="prices.length">
    <div class="space-y-4">
      <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Riwayat Harga Beli</h3>
      <ul class="divide-y divide-gray-100 dark:divide-gray-800">
        <li v-for="(item, index) in prices" :key="item.id" class="py-3 first:pt-0 last:pb-0">
          <RouterLink
            :to="{ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id: item.purchase_id } }"
            class="flex items-center justify-between gap-3 transition-opacity hover:opacity-80"
          >
            <div class="min-w-0">
              <div class="truncate text-sm font-medium text-gray-900 dark:text-gray-50">
                {{ item.supplier_name || 'Tanpa supplier' }}
              </div>
              <div class="truncate text-xs text-gray-500 dark:text-gray-400">
                {{ formatDate(item.purchased_on) }} · {{ item.qty }} buah · {{ item.outlet_name }}
              </div>
            </div>
            <div class="shrink-0 text-right">
              <div class="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-50">
                {{ formatCash(item.unit_price) }}
              </div>
              <div
                v-if="change(index)"
                class="text-xs tabular-nums"
                :class="change(index) > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'"
              >
                {{ change(index) > 0 ? 'Naik' : 'Turun' }} {{ formatCash(Math.abs(change(index))) }}
              </div>
            </div>
          </RouterLink>
        </li>
      </ul>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { formatDate, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getPriceHistory, type PurchasePrice } from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';

const props = defineProps<{ productId: string }>();
const prices = ref<PurchasePrice[]>([]);

/** Against the purchase before it; the oldest one shown has nothing to compare. */
const change = (index: number) => {
  const before = prices.value[index + 1];
  return before ? prices.value[index]!.unit_price - before.unit_price : 0;
};

onMounted(async () => {
  try {
    prices.value = await getPriceHistory(props.productId);
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Riwayat harga beli gagal dimuat' });
  }
});
</script>
