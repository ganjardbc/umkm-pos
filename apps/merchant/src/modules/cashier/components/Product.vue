<template>
  <div class="pos-product">
    <!-- Sticky Search, View Toggle & Category Pills -->
    <div class="pos-product__toolbar">
      <div class="flex items-center gap-2">
        <div ref="searchWrapRef" class="flex-1 min-w-0">
          <UiSearch
            v-model="form.search"
            type="search"
            placeholder="Cari produk..."
            class="w-full"
            @input="search"
          />
        </div>

        <SelectButton
          :model-value="viewMode"
          :options="viewModeOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-label="Mode tampilan produk"
          class="pos-view-toggle shrink-0 h-[42px]"
          @update:model-value="setViewMode"
        >
          <template #option="{ option }">
            <i :class="['pi', option.icon, 'text-sm!']" :title="option.label" />
          </template>
        </SelectButton>
      </div>

      <div
        v-if="!loadingCategory && listOfCategories && listOfCategories.length > 0"
        class="pos-product__categories"
      >
        <Chip
          label="Semua"
          role="button"
          tabindex="0"
          class="pos-category-chip"
          :class="!form.category_id ? 'pos-category-chip--active' : 'pos-category-chip--inactive'"
          @click="selectCategory(null)"
          @keydown.enter.prevent="selectCategory(null)"
          @keydown.space.prevent="selectCategory(null)"
        />
        <Chip
          v-for="category in listOfCategories"
          :key="category.id"
          :label="category.name"
          role="button"
          tabindex="0"
          class="pos-category-chip"
          :class="form.category_id === category.id ? 'pos-category-chip--active' : 'pos-category-chip--inactive'"
          @click="selectCategory(category.id)"
          @keydown.enter.prevent="selectCategory(category.id)"
          @keydown.space.prevent="selectCategory(category.id)"
        />
      </div>
    </div>

    <div
      v-if="!loading && loadError"
      class="flex flex-col items-center gap-3 py-10 text-center"
    >
      <span class="text-sm text-gray-500 dark:text-gray-400">Produk gagal dimuat.</span>
      <Button
        label="Coba Lagi"
        icon="pi pi-refresh"
        size="small"
        @click="fetchProduct"
      />
    </div>

    <UiEmptyState
      v-else-if="!loading && products && products.length === 0"
      icon="pi pi-box"
      title="Produk tidak ditemukan"
      description="Coba kata kunci lain atau pilih kategori berbeda."
      class="py-10!"
    />

    <!-- Grid View -->
    <div
      v-else-if="!loading && products && products.length > 0 && viewMode === 'grid'"
      class="grid gap-4"
      :class="isMobile ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3 2xl:grid-cols-4'"
    >
      <UiCard
        v-for="product in products"
        :key="product.id"
        role="button"
        :interactive="!isProductSoldOut(product) && !posStore.hasPendingCheckout"
        :tabindex="isProductSoldOut(product) || posStore.hasPendingCheckout ? -1 : 0"
        class="group p-0! gap-0! overflow-hidden text-left border! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color)"
        :class="[
          isProductSoldOut(product) || posStore.hasPendingCheckout
            ? 'opacity-60 cursor-not-allowed border-gray-200! dark:border-white/10!'
            : '',
          posStore.productQtyInCart(product.id) > 0 && !isProductSoldOut(product)
            ? 'border-primary! ring-1 ring-primary-200 dark:border-primary-500! dark:ring-primary-800'
            : 'border-gray-200/80! dark:border-white/10! hover:border-gray-300! dark:hover:border-white/20!',
        ]"
        @click="addProductToCart(product)"
        @keydown.enter.prevent="addProductToCart(product)"
        @keydown.space.prevent="addProductToCart(product)"
      >
        <!-- Edge-to-edge photo -->
        <div class="relative w-full h-32 bg-gray-100 dark:bg-dark flex items-center justify-center overflow-hidden">
          <img
            v-if="product.thumbnail"
            :src="product.thumbnail"
            :alt="product.name"
            class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
          >
          <i
            v-else
            class="pi pi-image text-3xl text-gray-300 dark:text-gray-600"
          />

          <!-- Sold out overlay -->
          <div
            v-if="isProductSoldOut(product)"
            class="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex items-center justify-center"
          >
            <span class="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              Habis
            </span>
          </div>

          <!-- Qty in cart badge (top-right) -->
          <span
            v-if="posStore.productQtyInCart(product.id) > 0"
            class="absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full bg-primary text-white text-xs font-extrabold flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-[#18181b]"
          >
            {{ posStore.productQtyInCart(product.id) }}×
          </span>

          <!-- Bottom-left: has options -->
          <span
            v-if="product.product_option_groups?.length"
            class="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-gray-700 shadow-2xs backdrop-blur-xs dark:bg-[#18181b]/90 dark:text-gray-200"
          >
            <i class="pi pi-sliders-h text-[9px]!" />
            Opsi
          </span>

          <!-- Bottom-right: low stock -->
          <span
            v-if="!isProductSoldOut(product) && product.stock_qty <= product.min_stock"
            class="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-2xs"
          >
            Sisa {{ product.stock_qty }}
          </span>
        </div>

        <!-- Product details -->
        <div class="flex flex-1 flex-col justify-between gap-2 p-3">
          <div class="space-y-0.5 min-w-0">
            <div class="text-sm font-bold text-gray-900 dark:text-gray-50 leading-snug line-clamp-2">
              {{ product.name }}
            </div>
            <div class="flex items-center justify-between gap-2 text-[11px] text-gray-400 dark:text-gray-500">
              <span class="truncate">{{ product.product_categories?.name || '-' }}</span>
              <span class="shrink-0">Stok {{ product.stock_qty }}</span>
            </div>
          </div>

          <div class="text-sm sm:text-base font-extrabold text-primary dark:text-primary-400">
            {{ getCurrency(product.price) }}
          </div>
        </div>
      </UiCard>
    </div>

    <!-- List View (fast for text-heavy / no-photo catalogs) -->
    <div
      v-else-if="!loading && products && products.length > 0 && viewMode === 'list'"
      class="grid gap-3 grid-cols-1 md:grid-cols-2"
    >
      <UiCard
        v-for="product in products"
        :key="product.id"
        role="button"
        :interactive="!isProductSoldOut(product) && !posStore.hasPendingCheckout"
        :tabindex="isProductSoldOut(product) || posStore.hasPendingCheckout ? -1 : 0"
        class="p-2.5! gap-0! flex-row! items-center text-left border! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color)"
        :class="[
          isProductSoldOut(product) || posStore.hasPendingCheckout
            ? 'opacity-60 cursor-not-allowed border-gray-200! dark:border-white/10!'
            : '',
          posStore.productQtyInCart(product.id) > 0 && !isProductSoldOut(product)
            ? 'border-primary! ring-1 ring-primary-200 dark:border-primary-500! dark:ring-primary-800'
            : 'border-gray-200/80! dark:border-white/10! hover:border-gray-300! dark:hover:border-white/20!',
        ]"
        @click="addProductToCart(product)"
        @keydown.enter.prevent="addProductToCart(product)"
        @keydown.space.prevent="addProductToCart(product)"
      >
        <div class="flex items-center gap-3 w-full min-w-0">
          <div class="relative w-13 h-13 shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-dark flex items-center justify-center">
            <img
              v-if="product.thumbnail"
              :src="product.thumbnail"
              :alt="product.name"
              class="w-full h-full object-cover"
            >
            <i
              v-else
              class="pi pi-image text-lg text-gray-300 dark:text-gray-600"
            />
            <span
              v-if="isProductSoldOut(product)"
              class="absolute inset-0 bg-black/55 flex items-center justify-center text-[9px] font-bold text-white uppercase"
            >
              Habis
            </span>
          </div>

          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="flex items-center gap-1.5">
              <span class="truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                {{ product.name }}
              </span>
              <i
                v-if="product.product_option_groups?.length"
                class="pi pi-sliders-h text-[10px]! text-primary shrink-0"
                title="Ada pilihan opsi"
              />
            </div>
            <div class="flex items-center gap-2 text-[11px] text-gray-400 dark:text-gray-500">
              <span class="truncate">{{ product.product_categories?.name || '-' }}</span>
              <span>•</span>
              <span
                class="shrink-0"
                :class="!isProductSoldOut(product) && product.stock_qty <= product.min_stock ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''"
              >
                Stok {{ product.stock_qty }}
              </span>
            </div>
          </div>

          <div class="flex flex-col items-end gap-1 shrink-0">
            <span class="text-sm font-extrabold text-primary dark:text-primary-400">
              {{ getCurrency(product.price) }}
            </span>
            <span
              v-if="posStore.productQtyInCart(product.id) > 0"
              class="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-white"
            >
              {{ posStore.productQtyInCart(product.id) }}×
            </span>
          </div>
        </div>
      </UiCard>
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat produk..."
    />

    <UiPagination
      v-if="pagination.pageCount > 1"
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
import { onMounted, onUnmounted, ref, computed } from 'vue';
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
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { getActiveCategories } from '@/modules/product-categories/services/api';

const VIEW_MODE_KEY = 'umkm_pos_cashier_view_mode';

const posStore = useCashierStore();

const props = defineProps({
  isUserInShift: {
    type: Boolean,
    default: false,
  },
  useQueueEntry: {
    type: Boolean,
    default: false,
  },
});

const readSavedViewMode = (): 'grid' | 'list' => {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

const viewModeOptions = [
  { value: 'grid' as const, label: 'Tampilan grid', icon: 'pi-th-large' },
  { value: 'list' as const, label: 'Tampilan list', icon: 'pi-list' },
];

const viewMode = ref<'grid' | 'list'>(readSavedViewMode());
const setViewMode = (mode: 'grid' | 'list') => {
  if (!mode) return;
  viewMode.value = mode;
  try {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // ignore storage quota / privacy errors
  }
};

// Keyboard shortcut: "/" focuses search, "Escape" clears search
const searchWrapRef = ref<HTMLElement | null>(null);
const onKeydown = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName?.toLowerCase();
  const isTyping = tag === 'input' || tag === 'textarea' || target?.isContentEditable;

  if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey) {
    const input = searchWrapRef.value?.querySelector('input');
    if (input) {
      event.preventDefault();
      input.focus();
    }
  } else if (event.key === 'Escape' && form.value.search && searchWrapRef.value?.contains(target)) {
    form.value.search = '';
    pagination.value.page = 1;
    fetchProduct();
  }
};

// Fetch Data
const loading = ref(false);
const products = ref();
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 12,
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
    };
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

onMounted(() => {
  fetchCategories();
  fetchProduct();
  window.addEventListener('keydown', onKeydown);
});

onUnmounted(() => {
  clearTimeout(searchDebounceTimer);
  window.removeEventListener('keydown', onKeydown);
});
</script>
<style>
@import "tailwindcss";
@import '@umkm-pos/ui/styles/themes.css';

.pos-product {
  @apply w-full space-y-4;
}

.pos-product__toolbar {
  @apply sticky top-14 z-10 py-3 space-y-3 bg-gray-50/95 backdrop-blur-xs;
}

.pos-view-toggle.p-selectbutton {
  @apply h-[42px] items-stretch;
}

.pos-view-toggle.p-selectbutton .p-togglebutton {
  @apply h-full! p-1!;
}

.pos-view-toggle.p-selectbutton .p-togglebutton-content {
  @apply h-full! px-2.5! py-0! flex items-center justify-center;
}

.dark .pos-product__toolbar {
  background-color: var(--dark-default);
}

.pos-product__categories {
  @apply flex items-center gap-2 overflow-x-auto pb-0.5;
  scrollbar-width: none;
}

.pos-product__categories::-webkit-scrollbar {
  display: none;
}

.pos-category-chip.p-chip {
  @apply shrink-0 whitespace-nowrap px-3.5! py-1.5! text-xs! font-semibold! border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color);
}

.pos-category-chip--active.p-chip {
  @apply bg-primary! text-white! border-primary! shadow-2xs;
}

.pos-category-chip--inactive.p-chip {
  @apply bg-white! text-gray-600! border-gray-200! hover:bg-gray-100! hover:text-gray-900! dark:bg-dark-secondary! dark:text-gray-300! dark:border-white/10! dark:hover:bg-white/5! dark:hover:text-gray-100!;
}
</style>
