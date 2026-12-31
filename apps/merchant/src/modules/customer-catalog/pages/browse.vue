<template>
  <div class="w-full space-y-3.5">
    <!-- Sticky search & category bar -->
    <div
      class="sticky top-14 z-10 -mx-4 -mt-4 space-y-2.5 border-b border-gray-200/70 bg-gray-50/95 px-4 pb-3 pt-3 backdrop-blur-md dark:border-white/5 dark:bg-[#0e0e0f]/95"
    >
      <IconField>
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="search"
          placeholder="Cari menu favoritmu..."
          fluid
        />
        <InputIcon
          v-if="search"
          class="pi pi-times cursor-pointer"
          role="button"
          aria-label="Hapus pencarian"
          @click="search = ''"
        />
      </IconField>

      <div class="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        <Chip
          label="Semua"
          role="button"
          tabindex="0"
          class="shrink-0 whitespace-nowrap px-3.5! py-1.5! text-xs! font-semibold! border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color)"
          :class="
            !selectedCategory
              ? 'bg-primary! text-white! border-primary! shadow-2xs'
              : 'bg-white! text-gray-600! border-gray-200! hover:bg-gray-100! hover:text-gray-900! dark:bg-dark-secondary! dark:text-gray-300! dark:border-white/10! dark:hover:bg-white/5! dark:hover:text-gray-100!'
          "
          @click="selectedCategory = ''"
          @keydown.enter.prevent="selectedCategory = ''"
          @keydown.space.prevent="selectedCategory = ''"
        />
        <Chip
          v-for="cat in categories"
          :key="cat.id"
          :label="cat.name"
          role="button"
          tabindex="0"
          class="shrink-0 whitespace-nowrap px-3.5! py-1.5! text-xs! font-semibold! border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-primary-color)"
          :class="
            selectedCategory === cat.id
              ? 'bg-primary! text-white! border-primary! shadow-2xs'
              : 'bg-white! text-gray-600! border-gray-200! hover:bg-gray-100! hover:text-gray-900! dark:bg-dark-secondary! dark:text-gray-300! dark:border-white/10! dark:hover:bg-white/5! dark:hover:text-gray-100!'
          "
          @click="selectedCategory = cat.id"
          @keydown.enter.prevent="selectedCategory = cat.id"
          @keydown.space.prevent="selectedCategory = cat.id"
        />
      </div>
    </div>

    <!-- Result count & active filter hint -->
    <div v-if="!loading && (products.length > 0 || hasActiveFilter)" class="flex items-center justify-between gap-2 px-0.5">
      <p class="text-xs font-medium text-gray-500 dark:text-gray-400">
        {{ products.length }} menu
        <template v-if="search.trim()"> untuk "{{ search.trim() }}"</template>
      </p>
      <Button
        v-if="hasActiveFilter"
        label="Reset"
        variant="text"
        size="small"
        class="px-2! py-0.5! text-xs! font-semibold!"
        @click="resetFilters"
      />
    </div>

    <!-- Loading state (PrimeVue Skeleton cards) -->
    <div v-if="loading" class="space-y-3">
      <UiCard
        v-for="n in 4"
        :key="n"
        class="p-3! gap-0! rounded-2xl! border! border-gray-100! dark:border-white/5!"
      >
        <div class="flex items-start gap-3">
          <Skeleton width="6rem" height="6rem" borderRadius="0.75rem" class="shrink-0" />
          <div class="flex min-h-24 flex-1 flex-col justify-between">
            <div class="space-y-2">
              <Skeleton width="75%" height="0.95rem" />
              <Skeleton width="45%" height="0.7rem" />
            </div>
            <div class="flex items-center justify-between gap-2">
              <Skeleton width="4.5rem" height="1rem" />
              <Skeleton width="5rem" height="2rem" borderRadius="0.75rem" />
            </div>
          </div>
        </div>
      </UiCard>
    </div>

    <!-- Empty state -->
    <UiCard v-else-if="products.length === 0" class="rounded-2xl! border! border-gray-100! dark:border-white/5!">
      <div class="flex flex-col items-center justify-center py-8 text-center space-y-2">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-dark dark:text-gray-500">
          <i class="pi pi-search text-xl!" />
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-gray-50">
          Menu tidak ditemukan
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Coba kata kunci atau kategori lain.
        </p>
        <Button
          v-if="hasActiveFilter"
          class="mt-2! rounded-xl!"
          label="Lihat Semua Menu"
          icon="pi pi-refresh"
          size="small"
          @click="resetFilters"
        />
      </div>
    </UiCard>

    <!-- Single-column mobile product list -->
    <div v-else class="space-y-3">
      <ProductCard
        v-for="product in products"
        :key="product.id"
        :product="product"
        :cart-qty="catalogStore.productQtyInCart(product.id)"
        :disabled="!catalogStore.isCashierOpen"
        @add="handleAddToCart"
      />
    </div>

    <ProductOptionDialog
      v-model:visibility="showOptionDialog"
      :product="optionProduct"
      @confirm="onOptionsConfirmed"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import ProductCard from '../components/ProductCard.vue';
// Shared with the cashier: same choice dialog, same option shape.
import ProductOptionDialog from '@/modules/cashier/components/ProductOptionDialog.vue';
import { useCatalogStore } from '../stores/index.ts';
import { getCatalogCategories, getCatalogProducts } from '../services/api.ts';

const route = useRoute();
const outletId = route.params.outletId as string;
const catalogStore = useCatalogStore();

const categories = ref<any[]>([]);
const products = ref<any[]>([]);
const selectedCategory = ref('');
const search = ref('');
const loading = ref(false);
let searchTimer: number | undefined;

const hasActiveFilter = computed(() => Boolean(selectedCategory.value || search.value.trim()));

const resetFilters = () => {
  selectedCategory.value = '';
  search.value = '';
};

const loadProducts = async () => {
  try {
    loading.value = true;
    const response = await getCatalogProducts({
      outlet_id: outletId,
      category_id: selectedCategory.value || undefined,
      search: search.value.trim() || undefined,
      limit: 100,
    });
    products.value = response.data?.data?.data || [];
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat menu.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loading.value = false;
  }
};

const handleAddToCart = (product: any) => {
  if (!catalogStore.isCashierOpen) {
    showToast({
      type: 'warn',
      title: 'Kasir belum dibuka',
      message: 'Outlet belum menerima pesanan saat ini.',
    });
    return;
  }

  if (Number(product.stock_qty) <= 0) {
    showToast({
      type: 'warn',
      title: 'Stok habis',
      message: `${product.name} sedang tidak tersedia.`,
    });
    return;
  }

  if (catalogStore.productQtyInCart(product.id) >= Number(product.stock_qty)) {
    showToast({
      type: 'warn',
      title: 'Batas stok tercapai',
      message: `Stok ${product.name} tersisa ${product.stock_qty}.`,
    });
    return;
  }

  if (product.product_option_groups?.length) {
    optionProduct.value = product;
    showOptionDialog.value = true;
    return;
  }
  catalogStore.addToCart(product);
};

const optionProduct = ref<any>(null);
const showOptionDialog = ref(false);
const onOptionsConfirmed = (options: any[]) => {
  catalogStore.addToCart(optionProduct.value, options);
};

watch(selectedCategory, () => {
  if (searchTimer) {
    window.clearTimeout(searchTimer);
    searchTimer = undefined;
  }
  loadProducts();
});

watch(search, () => {
  if (searchTimer) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    searchTimer = undefined;
    loadProducts();
  }, 300);
});

onMounted(async () => {
  try {
    const categoriesResponse = await getCatalogCategories(outletId);
    categories.value = categoriesResponse.data?.data || [];
    await loadProducts();
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat katalog.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
});

onBeforeUnmount(() => {
  if (searchTimer) window.clearTimeout(searchTimer);
});
</script>

<style scoped>
.no-scrollbar {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
