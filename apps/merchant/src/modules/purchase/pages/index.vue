<template>
  <div class="w-full space-y-4">
    <UiCard>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs text-gray-500 dark:text-gray-400">Utang ke supplier</div>
          <div class="text-2xl font-extrabold tabular-nums text-gray-900 dark:text-gray-50">
            {{ formatCash(payables?.total_debt) }}
          </div>
          <div v-if="payables?.total_overdue" class="text-xs font-medium text-red-600 dark:text-red-400">
            {{ formatCash(payables.total_overdue) }} lewat jatuh tempo
          </div>
        </div>
        <div class="flex flex-wrap gap-2 shrink-0">
          <Button
            v-if="canCreate"
            label="Catat"
            icon="pi pi-plus"
            class="flex-1"
            @click="router.push({ name: `${PREFIX_ROUTE_NAME}-create` })"
          />
          <Button
            label="Supplier"
            icon="pi pi-truck"
            severity="secondary"
            variant="outlined"
            class="flex-1"
            @click="router.push({ name: `${PREFIX_ROUTE_NAME}-suppliers` })"
          />
        </div>
      </div>
    </UiCard>

    <Tabs v-model:value="tab" @update:value="onTabChange">
      <TabList class="bg-transparent!">
        <Tab value="all">Semua</Tab>
        <Tab value="open">Belum Lunas</Tab>
      </TabList>
    </Tabs>

    <UiLoading v-if="loading" message="Memuat pembelian..." />

    <UiEmptyState
      v-else-if="!purchases.length"
      icon="pi pi-shopping-bag"
      :title="tab === 'open' ? 'Tidak ada utang' : 'Belum ada pembelian'"
      :description="
        tab === 'open'
          ? 'Semua pembelian di outlet ini sudah lunas.'
          : 'Barang yang dibeli dari supplier akan tampil di sini.'
      "
    />

    <UiCard v-else>
      <ul class="divide-y divide-gray-100 dark:divide-gray-700">
        <li
          v-for="item in purchases"
          :key="item.id"
          class="py-3 first:pt-0 last:pb-0"
        >
          <RouterLink
            :to="{ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id: item.id } }"
            class="flex items-start justify-between gap-3 transition-opacity hover:opacity-80"
          >
            <div class="min-w-0 space-y-0.5">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                {{ item.supplier?.name || 'Tanpa supplier' }}
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ formatDate(item.purchased_on) }} · {{ item.item_count }} barang<template v-if="item.invoice_no">
                  · {{ item.invoice_no }}</template>
              </div>
              <div
                v-if="item.debt > 0 && item.due_on"
                class="text-xs"
                :class="item.is_overdue ? 'font-medium text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'"
              >
                Jatuh tempo {{ formatDate(item.due_on) }}
              </div>
            </div>
            <div class="shrink-0 text-right space-y-1">
              <div
                class="text-sm font-bold tabular-nums"
                :class="item.status === 'cancelled' ? 'line-through text-gray-400' : 'text-gray-900 dark:text-gray-50'"
              >
                {{ formatCash(item.total) }}
              </div>
              <div v-if="item.status === 'partial'" class="text-xs tabular-nums text-gray-500 dark:text-gray-400">
                Sisa {{ formatCash(item.debt) }}
              </div>
              <Tag v-bind="statusTag(item)" />
            </div>
          </RouterLink>
        </li>
      </ul>
    </UiCard>

    <UiPagination v-model="pagination" @page="onPageChange" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { formatDate, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getPayables, getPurchases, type Payables, type PurchaseRow } from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { CREATE } from '@/modules/purchase/services/rbac.ts';
import { statusTag } from '@/modules/purchase/services/status.ts';

const router = useRouter();
const outlet = getOutlet();
const canCreate = isHasPermission(CREATE);

const loading = ref(true);
// The dashboard reminder opens the unpaid ones.
const tab = ref<'all' | 'open'>(useRoute().query.status === 'open' ? 'open' : 'all');
const purchases = ref<PurchaseRow[]>([]);
const payables = ref<Payables | null>(null);
const pagination = ref({ page: 1, pageCount: 0, rows: 10, totalRecords: 0 });

const fail = (error: unknown) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Pembelian gagal dimuat' });

let latest = 0;
const load = async () => {
  const request = ++latest;
  loading.value = true;
  try {
    const { data, meta } = await getPurchases({
      outlet_id: outlet.id,
      page: pagination.value.page,
      limit: pagination.value.rows,
      status: tab.value === 'open' ? 'open' : undefined,
    });
    // The tab was switched while this was loading.
    if (request !== latest) return;
    purchases.value = data;
    pagination.value.totalRecords = meta.total;
    pagination.value.pageCount = meta.totalPages;
  } catch (error) {
    if (request === latest) fail(error);
  } finally {
    if (request === latest) loading.value = false;
  }
};

const onTabChange = () => {
  pagination.value.page = 1;
  load();
};

const onPageChange = (event: { page: number }) => {
  pagination.value.page = event.page + 1;
  load();
};

onMounted(() => {
  load();
  getPayables(outlet.id)
    .then((result) => (payables.value = result))
    .catch(fail);
});
</script>
