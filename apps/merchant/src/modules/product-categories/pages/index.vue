<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari kategori..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        v-if="isCanCreate"
        icon="pi pi-plus"
        label="Tambah Kategori"
        class="w-full md:w-[192px]"
        @click="addCategory"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat kategori..."
    />

    <UiEmptyState
      v-else-if="categories.length === 0"
      icon="pi pi-tags"
      :title="hasSearch ? 'Kategori tidak ditemukan' : 'Belum ada kategori'"
      :description="hasSearch ? 'Ubah pencarian.' : 'Tambahkan kategori untuk mengelompokkan produk.'"
    />

    <div
      v-else
      class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <UiCard
        v-for="category in categories"
        :key="category.id"
        class="relative overflow-hidden flex flex-col justify-between cursor-pointer transition-shadow hover:shadow-md!"
        @click="onDetailCategory(category)"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <p class="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 dark:text-slate-50">
              {{ category.name }}
            </p>
            <Tag
              :value="category.is_active ? 'Aktif' : 'Tidak Aktif'"
              :severity="category.is_active ? 'success' : 'danger'"
              class="capitalize text-xs! shrink-0"
            />
          </div>

          <p class="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
            {{ category.description || 'Tanpa deskripsi' }}
          </p>
        </div>

        <div v-if="isCanUpdate || isCanDelete" @click.stop>
          <Divider class="my-3!" />

          <div class="flex items-center justify-end gap-2">
            <Button
              v-if="isCanUpdate"
              severity="secondary"
              variant="outlined"
              icon="pi pi-pencil"
              label="Ubah"
              size="small"
              @click="onEditCategory(category)"
            />
            <Button
              v-if="isCanDelete"
              severity="danger"
              variant="outlined"
              icon="pi pi-trash"
              label="Hapus"
              size="small"
              @click="onDeleteCategory(category)"
            />
          </div>
        </div>
      </UiCard>
    </div>

    <UiPagination
      v-model="pagination"
      class="px-0!"
      @page="onPageChange"
    />

    <CategoryFormDialog
      v-model:visibility="showFormModal"
      :category="editingCategory"
      @saved="fetchCategory"
    />

    <CategoryDetailDialog
      v-model:visibility="showDetailModal"
      :category="detailCategory"
      :can-update="isCanUpdate"
      @edit="onEditCategory"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { getListCategories, deleteCategories } from '@/modules/product-categories/services/api';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import CategoryFormDialog from '@/modules/product-categories/components/CategoryFormDialog.vue';
import CategoryDetailDialog from '@/modules/product-categories/components/CategoryDetailDialog.vue';
import { CREATE, UPDATE, DELETE } from '@/modules/product-categories/services/rbac';

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Fetch Data
const loading = ref(false);
const categories = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const form = ref({
  search: '',
});

const hasSearch = computed(() => Boolean(form.value.search.trim()));

const fetchCategory = async () => {
  try {
    loading.value = true;

    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      ...(form.value.search && { search: form.value.search }),
    };
    const response = await getListCategories(payload);
    const { data, meta } = response?.data?.data || {};

    categories.value = data || [];
    pagination.value.totalRecords = meta?.total;
    pagination.value.pageCount = meta?.totalPages;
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
  fetchCategory();
};

// Modals
const showFormModal = ref(false);
const editingCategory = ref<any>(null);
const showDetailModal = ref(false);
const detailCategory = ref<any>(null);

// Actions
const addCategory = () => {
  editingCategory.value = null;
  showFormModal.value = true;
};

const onDetailCategory = (category: any) => {
  detailCategory.value = category;
  showDetailModal.value = true;
};

const onEditCategory = (category: any) => {
  editingCategory.value = category;
  showFormModal.value = true;
};

// Delete Process
const removeCategory = async (id: string) => {
  try {
    showLoading();

    const response = await deleteCategories(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Kategori berhasil dihapus.',
      });
      fetchCategory();
    }
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    hideLoading();
  }
};

const onDeleteCategory = (category: any) => {
  showConfirm({
    header: 'Hapus Kategori',
    message: 'Apakah Anda yakin ingin menghapus kategori ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removeCategory(category?.id);
    },
  });
};

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchCategory();
  }, 300);
};

onMounted(() => {
  fetchCategory();
});

onUnmounted(() => {
  clearTimeout(searchDebounceTimer);
});
</script>

<style scoped></style>
