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

      <UiCard v-else>
        <DataTable :value="inventory" size="small" scrollable>
          <Column header="Produk">
            <template #body="{ data }">
              <div class="font-medium">{{ data.name || data.products?.name || '-' }}</div>
              <div class="text-xs text-gray-400">{{ data.product_categories?.name || data.category_name || '-' }}</div>
            </template>
          </Column>
          <Column header="Stok">
            <template #body="{ data }">
              <span
                class="font-semibold"
                :class="Number(data.stock_qty ?? 0) <= Number(data.min_stock ?? 0) ? 'text-amber-600' : ''"
              >
                {{ data.stock_qty ?? 0 }}
              </span>
            </template>
          </Column>
          <Column header="Batas Min.">
            <template #body="{ data }">{{ data.min_stock ?? 0 }}</template>
          </Column>
          <Column header="Status">
            <template #body="{ data }">
              <Tag
                v-if="Number(data.stock_qty ?? 0) <= 0"
                value="Habis"
                severity="danger"
                class="text-xs!"
              />
              <Tag
                v-else-if="Number(data.stock_qty ?? 0) <= Number(data.min_stock ?? 0)"
                value="Stok Menipis"
                severity="warn"
                class="text-xs!"
              />
              <Tag
                v-else
                value="Aman"
                severity="success"
                class="text-xs!"
              />
            </template>
          </Column>
          <Column v-if="isCanAdjust" header="Aksi">
            <template #body="{ data }">
              <Button
                label="Sesuaikan"
                icon="pi pi-sliders-h"
                severity="secondary"
                variant="outlined"
                size="small"
                @click="openAdjustStockModal(data)"
              />
            </template>
          </Column>
        </DataTable>
      </UiCard>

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
        <DataTable :value="stocks" size="small" scrollable>
          <Column header="Produk">
            <template #body="{ data }">{{ data.products?.name || '-' }}</template>
          </Column>
          <Column header="Perubahan">
            <template #body="{ data }">
              <span :class="data.change_qty > 0 ? 'text-green-600' : 'text-red-600'" class="font-semibold">
                {{ data.change_qty > 0 ? `+${data.change_qty}` : (data.change_qty ?? '-') }}
              </span>
            </template>
          </Column>
          <Column header="Stok Setelahnya">
            <template #body="{ data }">{{ data.stock_after ?? '-' }}</template>
          </Column>
          <Column header="Alasan">
            <template #body="{ data }">{{ data.reason || '-' }}</template>
          </Column>
          <Column header="Waktu">
            <template #body="{ data }">{{ formatDateTime(data.created_at) }}</template>
          </Column>
        </DataTable>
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
