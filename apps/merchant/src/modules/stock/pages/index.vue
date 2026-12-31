<template>
  <div class="w-full space-y-4">
    <!-- Tabs: Inventori & Riwayat -->
    <Tabs v-model:value="activeTab" @update:value="onTabChange">
      <TabList class="bg-transparent!">
        <Tab value="inventory">Inventori</Tab>
        <Tab value="history">Riwayat</Tab>
      </TabList>
    </Tabs>

    <!-- Search + Filter + Opname -->
    <div class="flex flex-col md:flex-row gap-3">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          :placeholder="activeTab === 'inventory' ? 'Cari produk di inventori...' : 'Cari riwayat stok...'"
          class="w-full"
          @input="search"
        />
      </div>

      <Button
        v-if="activeTab === 'inventory'"
        icon="pi pi-exclamation-triangle"
        label="Stok Menipis"
        :severity="lowStockOnly ? 'warn' : 'secondary'"
        :variant="lowStockOnly ? undefined : 'outlined'"
        class="w-full md:w-auto"
        @click="toggleLowStock"
      />

      <Button
        v-if="isCanAdjust"
        icon="pi pi-list-check"
        label="Stok Opname"
        severity="secondary"
        variant="outlined"
        class="w-full md:w-auto"
        @click="router.push({ name: 'stock-opname' })"
      />
    </div>

    <!-- Tab 1: Inventori -->
    <template v-if="activeTab === 'inventory'">
      <UiLoading
        v-if="loadingInventory"
        message="Memuat inventori..."
      />

      <UiEmptyState
        v-else-if="inventory.length === 0"
        icon="pi pi-box"
        :title="hasInventoryFilter ? 'Stok tidak ditemukan' : 'Belum ada data inventori'"
        :description="hasInventoryFilter ? 'Ubah pencarian atau filter.' : 'Produk yang ditambahkan akan tampil di sini.'"
      />

      <div v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <UiCard
          v-for="item in inventory"
          :key="item.product_id || item.id"
        >
          <div class="flex flex-col h-full justify-between gap-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                  {{ item.name || item.products?.name || '-' }}
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {{ item.product_categories?.name || item.category_name || 'Tanpa kategori' }}
                </div>
              </div>
              <Tag
                v-if="Number(item.stock_qty ?? 0) <= 0"
                value="Habis"
                severity="danger"
                class="text-[11px]! shrink-0"
              />
              <Tag
                v-else-if="Number(item.stock_qty ?? 0) <= Number(item.min_stock ?? 0)"
                value="Menipis"
                severity="warn"
                class="text-[11px]! shrink-0"
              />
              <Tag
                v-else
                value="Aman"
                severity="success"
                class="text-[11px]! shrink-0"
              />
            </div>

            <div class="grid grid-cols-2 gap-2 rounded-xl bg-gray-50 dark:bg-dark p-3">
              <div>
                <div class="text-[11px] text-gray-500 dark:text-gray-400">Stok Saat Ini</div>
                <div
                  class="text-base font-extrabold"
                  :class="
                    Number(item.stock_qty ?? 0) <= 0
                      ? 'text-red-600 dark:text-red-400'
                      : Number(item.stock_qty ?? 0) <= Number(item.min_stock ?? 0)
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-gray-900 dark:text-gray-50'
                  "
                >
                  {{ item.stock_qty ?? 0 }}
                </div>
              </div>
              <div>
                <div class="text-[11px] text-gray-500 dark:text-gray-400">Batas Min.</div>
                <div class="text-base font-bold text-gray-700 dark:text-gray-300">
                  {{ item.min_stock ?? 0 }}
                </div>
              </div>
            </div>

            <Button
              v-if="isCanAdjust"
              label="Sesuaikan Stok"
              icon="pi pi-sliders-h"
              severity="secondary"
              variant="outlined"
              size="small"
              fluid
              @click="openAdjustStockModal(item)"
            />
          </div>
        </UiCard>
      </div>

      <UiPagination
        v-model="inventoryPagination"
        class="px-0!"
        @page="onInventoryPageChange"
      />
    </template>

    <!-- Tab 2: Riwayat -->
    <template v-else>
      <UiLoading
        v-if="loading"
        message="Memuat riwayat stok..."
      />

      <UiEmptyState
        v-else-if="stocks.length === 0"
        icon="pi pi-history"
        :title="hasSearch ? 'Riwayat stok tidak ditemukan' : 'Belum ada riwayat stok'"
        :description="hasSearch ? 'Ubah pencarian.' : 'Perubahan stok dari transaksi atau penyesuaian akan tampil di sini.'"
      />

      <UiCard v-else>
        <div class="divide-y divide-gray-100 dark:divide-gray-800">
          <div
            v-for="log in stocks"
            :key="log.id"
            class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-xs font-extrabold"
                :class="
                  log.change_qty > 0
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                    : 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                "
              >
                {{ log.change_qty > 0 ? `+${log.change_qty}` : (log.change_qty ?? '-') }}
              </div>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                  {{ log.products?.name || '-' }}
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {{ movementReason(log.reason) }} · {{ formatDateTime(log.created_at) }}
                </div>
              </div>
            </div>

            <div class="text-right shrink-0">
              <div class="text-[11px] text-gray-400">Stok akhir</div>
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50">
                {{ log.stock_after ?? '-' }}
              </div>
            </div>
          </div>
        </div>
      </UiCard>

      <UiPagination
        v-model="pagination"
        class="px-0!"
        @page="onPageChange"
      />
    </template>
  </div>

  <AdjustStockModal
    v-if="isCanAdjust"
    v-model:visibility="showAdjustStockModal"
    :product="selectedAdjustStock"
    @cancel="showAdjustStockModal = false"
    @submit="submitAdjustStockModal"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { ADJUST } from '@/modules/stock/services/rbac.ts';
import { getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { getListInventory, getListStock } from '@/modules/stock/services/api.ts';
import { postAdjustStock } from '@/modules/product-lists/services/api.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { movementReason } from '@/modules/product-lists/helpers/stock';
import AdjustStockModal from '@/modules/product-lists/components/AdjustStockModal.vue';

const route = useRoute();
const router = useRouter();
const isCanAdjust = computed(() => isHasPermission(ADJUST));

const activeTab = ref<'inventory' | 'history'>('inventory');
const lowStockOnly = ref(route.query.low === '1');

const form = ref({
  search: '',
});

const hasSearch = computed(() => Boolean(form.value.search.trim()));
const hasInventoryFilter = computed(() => hasSearch.value || lowStockOnly.value);

// Inventory
const loadingInventory = ref(false);
const inventory = ref<any[]>([]);
const inventoryPagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchInventory = async () => {
  try {
    loadingInventory.value = true;
    const payload = {
      page: inventoryPagination.value.page,
      limit: inventoryPagination.value.rows,
      outlet_id: getOutlet()?.id,
      ...(lowStockOnly.value && { low_stock_only: true }),
      ...(form.value.search?.trim() && { search: form.value.search.trim() }),
    };
    const response = await getListInventory(payload);
    const { data, meta } = response?.data?.data || {};

    inventory.value = data || [];
    inventoryPagination.value.totalRecords = meta?.total || 0;
    inventoryPagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingInventory.value = false;
  }
};

const onInventoryPageChange = (event: any) => {
  inventoryPagination.value.page = event.page + 1;
  fetchInventory();
};

const toggleLowStock = () => {
  lowStockOnly.value = !lowStockOnly.value;
  inventoryPagination.value.page = 1;
  fetchInventory();
};

// Stock history logs
const loading = ref(false);
const stocks = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchStock = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      outlet_id: getOutlet()?.id,
      ...(form.value.search?.trim() && { search: form.value.search.trim() }),
    };
    const response = await getListStock(payload);
    const { data, meta } = response?.data?.data || {};

    stocks.value = data || [];
    pagination.value.totalRecords = meta?.total || 0;
    pagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loading.value = false;
  }
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchStock();
};

const onTabChange = () => {
  if (activeTab.value === 'inventory') {
    inventoryPagination.value.page = 1;
    fetchInventory();
  } else {
    pagination.value.page = 1;
    fetchStock();
  }
};

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    if (activeTab.value === 'inventory') {
      inventoryPagination.value.page = 1;
      fetchInventory();
    } else {
      pagination.value.page = 1;
      fetchStock();
    }
  }, 300);
};

// Adjust stock modal from inventory row
const showAdjustStockModal = ref(false);
const selectedAdjustStock = ref<any>(null);

const openAdjustStockModal = (item: any) => {
  selectedAdjustStock.value = {
    id: item.product_id || item.id,
    name: item.name || item.products?.name,
    stock_qty: Number(item.stock_qty ?? 0),
  };
  showAdjustStockModal.value = true;
};

const submitAdjustStockModal = async (payload: any) => {
  try {
    showLoading();
    const response = await postAdjustStock({
      ...payload,
      outlet_id: getOutlet()?.id,
    });
    if (response?.data?.success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Stok berhasil disesuaikan.',
      });
      showAdjustStockModal.value = false;
      selectedAdjustStock.value = null;
      fetchInventory();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Penyesuaian Stok Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    hideLoading();
  }
};

onMounted(() => {
  fetchInventory();
});
</script>

<style scoped>
</style>
