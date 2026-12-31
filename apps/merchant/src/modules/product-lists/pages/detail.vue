<template>
  <div class="w-full space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="onBack"
        />
        <h1 class="text-lg font-semibold">
          Detail Produk
        </h1>
      </div>

      <Button
        v-if="productDetail && isCanUpdate"
        icon="pi pi-pencil"
        label="Ubah Produk"
        size="small"
        @click="onEdit"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat produk..." />

    <template v-else-if="productDetail">
      <!-- Product Hero & KPI Summary -->
      <UiCard>
        <div class="flex flex-col md:flex-row gap-5">
          <UiLazyImage
            :src="productDetail.thumbnail"
            :alt="productDetail.name || 'Gambar Produk'"
            show-error-label
            class="w-28 h-28 md:w-36 md:h-36 shrink-0 rounded-2xl border border-gray-200 dark:border-gray-800"
            icon-class="text-3xl text-gray-300 dark:text-gray-600"
          />

          <div class="flex-1 min-w-0 space-y-4">
            <div class="space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
                  {{ productDetail.name }}
                </h2>
                <Tag
                  :value="productDetail.is_active ? 'Aktif' : 'Tidak Aktif'"
                  :severity="productDetail.is_active ? 'success' : 'danger'"
                />
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span class="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-dark px-2.5 py-0.5 font-medium text-gray-700 dark:text-gray-300">
                  <i class="pi pi-tag text-[10px]!" />
                  {{ productDetail.product_categories?.name || 'Tanpa kategori' }}
                </span>
                <span>Diperbarui {{ formatDateTime(productDetail.updated_at || productDetail.created_at) }}</span>
              </div>
            </div>

            <!-- KPI Metric Tiles -->
            <div
              class="grid grid-cols-1 sm:grid-cols-2 gap-3"
              :class="isCanUpdate ? 'lg:grid-cols-3' : ''"
            >
              <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-dark p-3">
                <div class="text-xs text-gray-500 dark:text-gray-400">Harga Jual</div>
                <div class="mt-0.5 text-lg font-extrabold text-primary dark:text-primary-400">
                  {{ getCurrency(productDetail.price) }}
                </div>
              </div>

              <div
                v-if="isCanUpdate"
                class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-dark p-3"
              >
                <div class="text-xs text-gray-500 dark:text-gray-400">Modal</div>
                <div class="mt-0.5 text-lg font-extrabold text-gray-900 dark:text-gray-50">
                  {{ getCurrency(productDetail.cost) }}
                </div>
              </div>

              <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-dark p-3">
                <div class="text-xs text-gray-500 dark:text-gray-400">Stok Tersedia</div>
                <div class="mt-0.5 flex items-center gap-2">
                  <span class="text-lg font-extrabold text-gray-900 dark:text-gray-50">
                    {{ productDetail.stock_qty }}
                  </span>
                  <Tag
                    v-if="isLowStock(productDetail)"
                    value="Menipis"
                    severity="warn"
                    class="text-[10px]!"
                  />
                  <span class="text-xs text-gray-400">
                    (min {{ productDetail.min_stock }})
                  </span>
                </div>
              </div>
            </div>

            <!-- Product Options -->
            <div v-if="productDetail.product_option_groups?.length" class="space-y-2 pt-1">
              <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Pilihan Produk
              </div>
              <div class="flex flex-col gap-2">
                <div
                  v-for="group in productDetail.product_option_groups"
                  :key="group.id"
                  class="rounded-xl border border-gray-100 dark:border-gray-800 p-3 space-y-1.5"
                >
                  <div class="flex items-center gap-2 text-xs">
                    <span class="font-semibold text-gray-900 dark:text-gray-50">{{ group.name }}</span>
                    <span class="text-gray-400">
                      {{ group.is_required ? 'Wajib' : 'Opsional' }} · {{ group.allow_multiple ? 'Pilih banyak' : 'Pilih satu' }}
                    </span>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <span
                      v-for="opt in group.product_options"
                      :key="opt.id"
                      class="rounded-full bg-gray-100 dark:bg-dark px-2.5 py-0.5 text-xs text-gray-700 dark:text-gray-300"
                    >
                      {{ opt.name }}<span v-if="Number(opt.price_delta) > 0" class="text-primary dark:text-primary-400 font-semibold"> +{{ getCurrency(opt.price_delta) }}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>

      <PriceHistoryCard v-if="canReadPurchases" :product-id="productID" />

      <!-- Riwayat Stok -->
      <UiCard>
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Riwayat Stok
            </h3>
            <Button
              v-if="isCanAdjust"
              icon="pi pi-sliders-h"
              label="Sesuaikan Stok"
              size="small"
              severity="secondary"
              variant="outlined"
              @click="openAdjustStockModal"
            />
          </div>

          <UiSearch
            v-model="stockForm.search"
            type="search"
            placeholder="Cari alasan perubahan stok..."
            class="w-full"
            @input="searchStock"
          />

          <div v-if="loadingStockLogs" class="flex justify-center py-6">
            <i class="pi pi-spin pi-spinner text-xl text-gray-400" />
          </div>

          <div
            v-else-if="stockLogs.length === 0"
            class="py-8 text-center text-sm text-gray-400"
          >
            Belum ada riwayat stok.
          </div>

          <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
            <div
              v-for="log in stockLogs"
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
                  {{ log.change_qty > 0 ? `+${log.change_qty}` : log.change_qty }}
                </div>
                <div class="min-w-0">
                  <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                    {{ movementReason(log.reason) }}
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400">
                    {{ formatDateTime(log.created_at) }}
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

          <UiPagination
            v-model="stockPagination"
            @page="onStockPageChange"
          />
        </div>
      </UiCard>
    </template>
  </div>

  <AdjustStockModal
    v-model:visibility="showAdjustStockModal"
    :product="selectedAdjustStock"
    @cancel="cancelAdjustStockModal"
    @submit="submitAdjustStockModal"
  />
</template>
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getErrorMessage, getCurrency, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission, getOutlet } from '@/helpers/auth.ts';
import { getDetailProduct, getProductStock, postAdjustStock } from '@/modules/product-lists/services/api';
import { PREFIX_ROUTE_NAME } from '@/modules/product-lists/services/constants';
import { UPDATE, ADJUST } from '@/modules/product-lists/services/rbac';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import AdjustStockModal from '@/modules/product-lists/components/AdjustStockModal.vue';
import PriceHistoryCard from '@/modules/purchase/components/PriceHistoryCard.vue';
import { READ as PURCHASE_READ } from '@/modules/purchase/services/rbac.ts';
import { isLowStock, movementReason } from '@/modules/product-lists/helpers/stock';

const route = useRoute();
const router = useRouter();
const productID = computed(() => route.params.id as string);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanAdjust = computed(() => isHasPermission(ADJUST));
const canReadPurchases = isHasPermission(PURCHASE_READ);

// Fetch Detail
const loading = ref(true);
const productDetail = ref<any>(null);

const fetchDetail = async () => {
  loading.value = true;
  try {
    const outlet = getOutlet();
    const response = await getDetailProduct(productID.value, {
      outlet_id: outlet?.id,
    });
    const { data } = response?.data || {};
    productDetail.value = data || null;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat data.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loading.value = false;
  }
};

// Fetch Stock Logs
const stockLogs = ref<any[]>([]);
const loadingStockLogs = ref(false);
const stockPagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchStockLogs = async () => {
  try {
    loadingStockLogs.value = true;
    const payload = {
      page: stockPagination.value.page,
      limit: stockPagination.value.rows,
      product_id: productID.value,
      outlet_id: getOutlet()?.id,
      search: stockForm.value.search || undefined,
    };
    const response = await getProductStock(payload);
    const { data, meta } = response?.data?.data || {};

    stockLogs.value = data || [];
    stockPagination.value.totalRecords = meta?.total || 0;
    stockPagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat riwayat stok.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingStockLogs.value = false;
  }
};

const onStockPageChange = (event: any) => {
  stockPagination.value.page = event.page + 1;
  fetchStockLogs();
};

// Search Stock
const stockForm = ref({
  search: '',
});

const searchStock = () => {
  stockPagination.value.page = 1;
  fetchStockLogs();
};

// Adjust Stock
const showAdjustStockModal = ref(false);
const selectedAdjustStock = ref(null);

const cancelAdjustStockModal = () => {
  showAdjustStockModal.value = false;
};

const openAdjustStockModal = () => {
  const payload = productDetail.value;
  showAdjustStockModal.value = true;
  selectedAdjustStock.value = {
    ...payload,
    stock_qty: Number(payload?.stock_qty),
  };
};

const submitAdjustStockModal = async (payload: any) => {
  try {
    showLoading();

    const response = await postAdjustStock({
      ...payload,
      outlet_id: getOutlet()?.id,
    });
    const { success } = response?.data || {};

    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Stok berhasil disesuaikan.'
      });
      showAdjustStockModal.value = false;
      selectedAdjustStock.value = null;

      fetchDetail();
      fetchStockLogs();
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

// Methods
const onBack = () => {
  router.back();
};

const onEdit = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: productID.value,
    }
  });
};

onMounted(() => {
  fetchDetail();
  fetchStockLogs();
});
</script>
