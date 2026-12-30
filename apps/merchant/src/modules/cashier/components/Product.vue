<template>
  <div class="pos-product">
    <div class="w-full space-y-4 bg-dark-primary dark:bg-dark!">
      <UiSearch
        v-model="form.search"
        type="search"
        placeholder="Cari produk..."
        class="w-full"
        @input="search"
      />
  
      <div
        v-if="!loadingCategory && listOfCategories && listOfCategories.length > 0"
        class="pos-product__categories"
      >
        <Tag
          value="Semua Kategori"
          :severity="!form.category_id ? 'success' : 'secondary'"
          :outlined="!!form.category_id"
          class="cursor-pointer px-4! py-2!"
          @click="selectCategory(null)"
        />
        <Tag
          v-for="category in listOfCategories"
          :key="category.id"
          :value="category.name"
          :severity="form.category_id === category.id ? 'success' : 'secondary'"
          :outlined="form.category_id !== category.id"
          class="cursor-pointer px-4! py-2!"
          @click="selectCategory(category.id)"
        />
      </div>
    </div>

    <div
      v-if="!loading && loadError"
      class="flex flex-col items-center gap-3 py-6"
    >
      <span>Produk gagal dimuat.</span>
      <Button
        label="Coba Lagi"
        icon="pi pi-refresh"
        size="small"
        @click="fetchProduct"
      />
    </div>

    <div
      v-else-if="!loading && products && products.length === 0"
    >
      <span class="w-full text-center flex justify-center">
        Produk tidak ditemukan.
      </span>
    </div>

    <div
      v-if="!loading && products && products.length > 0"
      class="pos-product__content"
      :class="{
        'pos-product__content-cols-2': isMobile,
        'pos-product__content-cols-3': isWeb,
      }"
    >
      <UiCard
        v-for="product in products"
        :key="product.id"
        class="overflow-hidden transition-opacity"
        :class="
          isProductSoldOut(product) || posStore.hasPendingCheckout
            ? 'opacity-50 cursor-not-allowed'
            : 'hover:shadow-lg! cursor-pointer'
        "
        @click="addProductToCart(product)"
      >
        <div class="relative space-y-2.5">
          <div
            class="relative w-full h-28 bg-gray-50 dark:bg-dark! rounded-xl flex items-center justify-center overflow-hidden"
          >
            <img
              v-if="product.thumbnail"
              :src="product.thumbnail"
              :alt="product.name"
              class="w-full h-full object-cover"
            >
            <i
              v-else
              class="pi pi-image text-4xl text-gray-400"
            />

            <!-- Bottom-left of the photo: never competes with the stock tag (top-right) or the price row -->
            <Tag
              v-if="product.product_option_groups?.length"
              severity="info"
              icon="pi pi-sliders-h"
              value="Ada pilihan"
              rounded
              class="absolute bottom-2 left-2 text-xs!"
            />
          </div>

          <Tag
            v-if="isProductSoldOut(product)"
            severity="danger"
            value="Habis"
            class="absolute top-0 right-0 text-xs!"
          />
          <Tag
            v-else-if="product.stock_qty <= product.min_stock"
            severity="warn"
            value="Stok Menipis"
            class="absolute top-0 right-0 text-xs!"
          />

          <div class="space-y-1">
            <div class="text-sm font-semibold truncate">
              {{ product.name }}
            </div>
            <div class="flex justify-between items-center gap-2">
              <div class="text-xs text-gray-400 truncate">
                {{ product.product_categories?.name || '-' }}
              </div>
              <div class="text-xs text-gray-400 shrink-0">
                Stok: {{ product.stock_qty }}
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2">
            <div class="text-base font-bold text-primary dark:text-primary-400">
              {{ getCurrency(product.price) }}
            </div>
            <Tag
              v-if="posStore.productQtyInCart(product.id) > 0"
              severity="success"
              :value="`${posStore.productQtyInCart(product.id)}×`"
              class="text-xs!"
            />
          </div>
        </div>
      </UiCard>
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat produk..."
    />

    <UiPagination
      v-model="pagination"
      no-padding
      @page="onPageChange"
    />

    <ProductOptionDialog
      v-model:visibility="showOptionDialog"
      :product="optionProduct"
      @confirm="onOptionsConfirmed"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { getErrorMessage, getCurrency } from '@umkm-pos/ui/helpers/utils';
import { getOutlet } from '@/helpers/auth.ts';
import { getListProduct } from '@/modules/product-lists/services/api';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { useCashierStore } from '@/modules/cashier/stores';
import type { CartOption } from '@/modules/cashier/stores/state.ts';
import ProductOptionDialog from '@/modules/cashier/components/ProductOptionDialog.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { getActiveCategories } from '@/modules/product-categories/services/api';

const posStore = useCashierStore();

const props = defineProps({
  isUserInShift: {
    type: Boolean,
    default: false,
  },
  useQueueEntry: {
    type: Boolean,
    default: false
  }
});

// Fetch Data
const loading = ref(false);
const products = ref();
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const loadError = ref(false);

const fetchProduct = async () => {
  try {
    loading.value = true;
    loadError.value = false;

    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      outlet_id: getOutlet()?.id,
      ...(form.value.search && { search: form.value.search }),
      ...(form.value.category_id && { category_id: form.value.category_id }),
    }
    const response = await getListProduct(payload);
    const { data, meta } = response?.data?.data || {};
    products.value = data || [];
    pagination.value.totalRecords = meta?.total;
    pagination.value.pageCount = meta?.totalPages;
  } catch (error) {
    loadError.value = true;
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat produk.',
    });
  } finally {
    loading.value = false;
  }
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchProduct();
};

// Search
const form = ref({
  search: '',
  category_id: null as string | null,
});

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchProduct();
  }, 300);
};

// Categories
const listOfCategories = ref<any[]>([]);
const loadingCategory = ref(false);

const fetchCategories = async () => {
  try {
    loadingCategory.value = true;

    const response = await getActiveCategories({ page: 1 });
    const { data } = response?.data || {};

    listOfCategories.value = data || [];
  } catch (err) {
    console.warn('fetch categories', err);
  } finally {
    loadingCategory.value = false;
  }
};

const selectCategory = (categoryId: string | null) => {
  if (form.value.category_id === categoryId) return;

  form.value.category_id = categoryId;
  pagination.value.page = 1;
  fetchProduct();
};

const optionProduct = ref<any>(null);
const showOptionDialog = ref(false);
const onOptionsConfirmed = (options: CartOption[]) => {
  posStore.addToCart(optionProduct.value, options);
};

// Cart
const isProductSoldOut = (product: any) =>
  product.stock_qty - posStore.productQtyInCart(product.id) <= 0;

const addProductToCart = (product: any) => {
  if (posStore.hasPendingCheckout) return;

  if (!props.isUserInShift) {
    showToast({
      type: 'warn',
      title: 'Tidak Dapat Menambah',
      message: 'Anda bukan kasir yang bertugas pada shift saat ini.',
    });
    return;
  }

  if (isProductSoldOut(product)) {
    showToast({
      type: 'warn',
      title: product.stock_qty <= 0 ? 'Stok Habis' : 'Stok Maksimal',
      message:
        product.stock_qty <= 0
          ? `Stok ${product.name} habis`
          : `Semua stok ${product.name} sudah ada di keranjang`,
    });
    return;
  }

  if (product.product_option_groups?.length) {
    optionProduct.value = product;
    showOptionDialog.value = true;
  } else {
    posStore.addToCart(product);
  }
};

// Device type
const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

const isMobile = computed(() => deviceType.value === 'mobile');
const isWeb = computed(() => deviceType.value === 'web');

onMounted(() => {
  fetchCategories();
  fetchProduct();
});
</script>
<style>
@import "tailwindcss";
@import '@umkm-pos/ui/styles/themes.css';

.pos-product {
  @apply w-full space-y-4;
}

.pos-product__content {
  @apply grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4;
}

.pos-product__categories {
  @apply flex items-center gap-2 overflow-x-auto pb-1;
  scrollbar-width: none;
}

.pos-product__categories::-webkit-scrollbar {
  display: none;
}
</style>
