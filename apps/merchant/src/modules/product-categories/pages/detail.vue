<template>
  <div class="max-w-2xl mx-auto space-y-5">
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
          Detail Kategori
        </h1>
      </div>

      <Button
        v-if="categoryDetail && isCanUpdate"
        icon="pi pi-pencil"
        label="Ubah Kategori"
        size="small"
        @click="onEdit"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat kategori..." />

    <template v-else-if="categoryDetail">
      <!-- Hero Identity -->
      <div class="flex items-center justify-between gap-4 px-1 py-1">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
              {{ categoryDetail.name || '-' }}
            </h2>
            <Tag
              :value="categoryDetail.is_active ? 'Aktif' : 'Tidak Aktif'"
              :severity="categoryDetail.is_active ? 'success' : 'danger'"
            />
          </div>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            Kategori Produk
          </p>
        </div>

        <div class="w-14 h-14 shrink-0 rounded-2xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
          <i class="pi pi-tag text-2xl!" />
        </div>
      </div>

      <!-- Informasi Kategori -->
      <UiCard>
        <div class="space-y-1">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Informasi Kategori
          </h3>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <div class="flex items-center gap-3 py-2.5 first:pt-1">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400 flex items-center justify-center">
                <i class="pi pi-tag text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Nama</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                  {{ categoryDetail.name || '-' }}
                </div>
              </div>
            </div>

            <div class="flex items-start gap-3 py-2.5">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center mt-0.5">
                <i class="pi pi-align-left text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Deskripsi</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 whitespace-pre-line break-words">
                  {{ categoryDetail.description || '-' }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 py-2.5 last:pb-0">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
                <i class="pi pi-clock text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Terakhir Diperbarui</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50">
                  {{ formatDateTime(categoryDetail.updated_at || categoryDetail.created_at) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>
    </template>
  </div>
</template>
<script lang="ts" setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { isHasPermission } from '@/helpers/auth.ts';
import { getDetailCategories } from '@/modules/product-categories/services/api';
import { PREFIX_ROUTE_NAME } from '@/modules/product-categories/services/constants';
import { UPDATE } from '@/modules/product-categories/services/rbac';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const route = useRoute();
const router = useRouter();
const categoryID = computed(() => route.params.id as string);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));

// Fetch Detail
const loading = ref(true);
const categoryDetail = ref<any>(null);

const fetchDetail = async () => {
  loading.value = true;
  try {
    const response = await getDetailCategories(categoryID.value);
    const { data } = response?.data || {};

    categoryDetail.value = data || null;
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

// Methods
const onBack = () => {
  router.back();
};

const onEdit = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: categoryID.value,
    },
  });
};

onMounted(() => {
  fetchDetail();
});
</script>
