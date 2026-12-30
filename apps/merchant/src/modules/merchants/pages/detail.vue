<template>
  <div class="w-full space-y-6">
    <!-- Merchant Hero Banner -->
    <template v-if="isCanReadMerchant">
      <UiLoading v-if="loadingMerchant" message="Memuat merchant..." />

      <UiCard v-else-if="merchantError">
        <div class="flex flex-col items-center gap-3 py-4 text-center">
          <p class="text-sm text-gray-600 dark:text-gray-300">
            {{ merchantError }}
          </p>
          <Button
            label="Coba Lagi"
            icon="pi pi-refresh"
            size="small"
            @click="fetchMerchant"
          />
        </div>
      </UiCard>

      <div
        v-else-if="merchantDetail"
        class="relative overflow-hidden rounded-2xl bg-primary dark:bg-primary-900 border border-transparent dark:border-primary-800 p-6 text-white shadow-sm"
      >
        <!-- Decorative soft circles (mirrors dashboard hero) -->
        <div class="pointer-events-none absolute -top-16 -right-10 w-52 h-52 rounded-full bg-white/15 dark:bg-white/5" />
        <div class="pointer-events-none absolute -bottom-16 right-28 w-36 h-36 rounded-full bg-white/10 dark:bg-white/5" />

        <div class="relative flex flex-col gap-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div class="flex items-start gap-4 min-w-0 flex-1">
              <div class="w-16 h-16 sm:w-18 sm:h-18 shrink-0 rounded-2xl overflow-hidden bg-white text-primary flex items-center justify-center text-2xl sm:text-3xl font-extrabold shadow-md ring-4 ring-white/20 dark:bg-white/10 dark:text-white dark:ring-white/10">
                <img
                  v-if="merchantDetail.logo"
                  :src="merchantDetail.logo"
                  :alt="merchantDetail.name"
                  class="w-full h-full object-cover"
                >
                <span v-else>{{ merchantDetail.name?.charAt(0)?.toUpperCase() }}</span>
              </div>

              <div class="min-w-0 flex-1 space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                  <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-white dark:text-gray-50 truncate">
                    {{ merchantDetail.name }}
                  </h1>
                  <span class="rounded-full bg-white/20 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white dark:text-primary-200">
                    Merchant
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-white/90 dark:text-gray-200">
                  <span class="inline-flex items-center gap-1.5">
                    <i class="pi pi-phone text-xs! opacity-85" />
                    <span>{{ merchantDetail.phone || 'Belum ada nomor telepon' }}</span>
                  </span>
                  <span class="inline-flex items-start gap-1.5 min-w-0">
                    <i class="pi pi-map-marker text-xs! opacity-85 mt-0.5 shrink-0" />
                    <span class="break-words">{{ merchantDetail.address || 'Belum ada alamat' }}</span>
                  </span>
                </div>
              </div>
            </div>

            <div v-if="isCanUpdateMerchant" class="shrink-0">
              <button
                type="button"
                class="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-xs transition-colors hover:bg-gray-50 cursor-pointer dark:bg-white/10 dark:text-white dark:border dark:border-white/15 dark:hover:bg-white/15"
                @click="onEditMerchant"
              >
                <i class="pi pi-pencil text-xs!" />
                <span>Ubah Merchant</span>
              </button>
            </div>
          </div>

          <!-- Summary Pills -->
          <div
            v-if="isCanReadOutlet && !loadingOutlets"
            class="flex flex-wrap items-center gap-2 pt-4 border-t border-white/20 dark:border-white/10"
          >
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-white">
              <i class="pi pi-building text-xs!" />
              {{ pagination.totalRecords }} Outlet
            </span>
            <template v-if="pagination.pageCount <= 1 && outlets.length > 0">
              <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                {{ activeOutletCount }} Aktif
              </span>
              <span
                v-if="inactiveOutletCount > 0"
                class="inline-flex items-center gap-1.5 rounded-full bg-white/15 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-white/90"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-gray-300" />
                {{ inactiveOutletCount }} Nonaktif
              </span>
            </template>
            <span
              v-if="currentActiveOutletName"
              class="inline-flex items-center gap-1.5 rounded-full bg-white/15 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-white"
            >
              <i class="pi pi-check-circle text-xs!" />
              Aktif sekarang: {{ currentActiveOutletName }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <!-- Outlets Management Section -->
    <div v-if="isCanReadOutlet" class="space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center gap-2">
            <h2 class="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
              Daftar Outlet
            </h2>
            <span
              v-if="!loadingOutlets && pagination.totalRecords > 0"
              class="rounded-full bg-gray-100 dark:bg-dark-secondary border border-gray-200/80 dark:border-white/10 px-2.5 py-0.5 text-xs font-bold text-gray-600 dark:text-gray-300"
            >
              {{ pagination.totalRecords }}
            </span>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Pilih outlet untuk mengelola meja, pengaturan shift, dan QR menu pelanggan.
          </p>
        </div>

        <div class="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto shrink-0">
          <UiSearch
            v-model="searchQuery"
            type="search"
            placeholder="Cari nama atau lokasi..."
            class="w-full sm:w-64"
            @input="onSearch"
          />
          <Button
            v-if="isCanCreateOutlet"
            icon="pi pi-plus"
            label="Tambah Outlet"
            class="w-full sm:w-auto shrink-0"
            @click="onCreateOutlet"
          />
        </div>
      </div>

      <UiLoading
        v-if="loadingOutlets"
        message="Memuat outlet..."
      />

      <UiEmptyState
        v-else-if="outlets.length === 0"
        icon="pi pi-building"
        :title="hasSearch ? 'Outlet tidak ditemukan' : 'Belum ada outlet'"
        :description="hasSearch ? 'Coba kata kunci pencarian lain.' : 'Tambahkan outlet pertama Anda untuk mulai beroperasi.'"
      />

      <div v-else class="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <UiCard
          v-for="outlet in outlets"
          :key="outlet.id"
          class="relative overflow-hidden cursor-pointer transition-shadow hover:shadow-md!"
          :class="outlet.id === activeOutletId ? 'border-primary! dark:border-primary-500!' : ''"
          @click="onDetailOutlet(outlet)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <img
                v-if="outlet.logo"
                :src="outlet.logo"
                :alt="outlet.name"
                class="w-12 h-12 rounded-lg object-cover shrink-0"
              >
              <div
                v-else
                class="w-12 h-12 rounded-lg bg-gray-100 dark:bg-dark flex items-center justify-center shrink-0"
              >
                <i class="pi pi-building text-lg text-gray-400" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {{ outlet.name }}
                  </p>
                  <span
                    v-if="outlet.id === activeOutletId"
                    class="shrink-0 rounded-full bg-primary-50 dark:bg-primary-900 px-1.5 py-0.5 text-[10px] font-semibold text-primary-700 dark:text-primary-200"
                  >
                    Dipilih
                  </span>
                </div>
                <p class="mt-0.5 truncate text-xs text-slate-400">
                  {{ outlet.location || '-' }}
                </p>
              </div>
            </div>
            <div class="shrink-0">
              <Tag
                :value="outlet.is_active ? 'Aktif' : 'Tidak Aktif'"
                :severity="outlet.is_active ? 'success' : 'danger'"
                class="capitalize text-xs!"
              />
            </div>
          </div>

          <template v-if="isCanUpdateOutlet || isCanDeleteOutlet">
            <Divider class="my-0!" />

            <div class="flex items-center justify-end gap-2" @click.stop>
              <Button
                v-if="isCanUpdateOutlet"
                severity="secondary"
                variant="outlined"
                icon="pi pi-pencil"
                label="Ubah"
                size="small"
                @click="onEditOutlet(outlet)"
              />
              <Button
                v-if="isCanDeleteOutlet"
                severity="danger"
                variant="outlined"
                icon="pi pi-trash"
                label="Hapus"
                size="small"
                @click="onDeleteOutlet(outlet)"
              />
            </div>
          </template>
        </UiCard>
      </div>

      <UiPagination
        v-if="pagination.pageCount > 1"
        v-model="pagination"
        class="px-0!"
        @page="onPageChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { hideLoading, showLoading } from '@umkm-pos/ui/helpers/loading';
import { getMerchant, getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { getDetailMerchants } from '@/modules/merchants/services/api.ts';
import { PREFIX_ROUTE_NAME as MERCHANT_ROUTE_NAME } from '@/modules/merchants/services/constants.ts';
import { READ as MERCHANT_READ, UPDATE as MERCHANT_UPDATE } from '@/modules/merchants/services/rbac.ts';
import { deleteOutlet, getListOutlet } from '@/modules/outlet/services/api.ts';
import { PREFIX_ROUTE_NAME as OUTLET_ROUTE_NAME } from '@/modules/outlet/services/constants.ts';
import {
  CREATE as OUTLET_CREATE,
  DELETE as OUTLET_DELETE,
  READ as OUTLET_READ,
  UPDATE as OUTLET_UPDATE,
} from '@/modules/outlet/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const router = useRouter();

// Tenant identity from session
const merchantID = computed(() => getMerchant()?.id as string);
const activeOutlet = computed(() => getOutlet());
const activeOutletId = computed(() => activeOutlet.value?.id as string | undefined);
const currentActiveOutletName = computed(() => activeOutlet.value?.name as string | undefined);

// RBAC
const isCanReadMerchant = computed(() => isHasPermission(MERCHANT_READ));
const isCanUpdateMerchant = computed(() => isHasPermission(MERCHANT_UPDATE));
const isCanReadOutlet = computed(() => isHasPermission(OUTLET_READ));
const isCanCreateOutlet = computed(() => isHasPermission(OUTLET_CREATE));
const isCanUpdateOutlet = computed(() => isHasPermission(OUTLET_UPDATE));
const isCanDeleteOutlet = computed(() => isHasPermission(OUTLET_DELETE));

// Merchant state
const merchantDetail = ref<any>(null);
const loadingMerchant = ref(false);
const merchantError = ref('');

// Outlet list state
const loadingOutlets = ref(false);
const outlets = ref<any[]>([]);
const searchQuery = ref('');
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 12,
  totalRecords: 0,
});

const hasSearch = computed(() => Boolean(searchQuery.value.trim()));
const activeOutletCount = computed(() => outlets.value.filter((o) => o.is_active).length);
const inactiveOutletCount = computed(() => outlets.value.filter((o) => !o.is_active).length);

const fetchMerchant = async () => {
  if (!isCanReadMerchant.value || !merchantID.value) return;
  loadingMerchant.value = true;
  merchantError.value = '';
  try {
    const response = await getDetailMerchants(merchantID.value);
    const { data } = response?.data || {};
    merchantDetail.value = data || null;
  } catch (error) {
    const message = getErrorMessage(error) || 'Terjadi kesalahan saat memuat merchant.';
    merchantError.value = message;
    showToast({
      type: 'error',
      title: 'Gagal memuat merchant.',
      message,
    });
  } finally {
    loadingMerchant.value = false;
  }
};

const fetchOutlets = async () => {
  if (!isCanReadOutlet.value) return;
  loadingOutlets.value = true;
  try {
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      ...(searchQuery.value.trim() && { search: searchQuery.value.trim() }),
    };
    const response = await getListOutlet(payload);
    const { data, meta } = response?.data?.data || {};

    outlets.value = data || [];
    pagination.value.totalRecords = meta?.total || 0;
    pagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat outlet.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingOutlets.value = false;
  }
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchOutlets();
};

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const onSearch = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchOutlets();
  }, 300);
};

// Actions
const onEditMerchant = () => {
  router.push({ name: `${MERCHANT_ROUTE_NAME}-edit` });
};

const onCreateOutlet = () => {
  router.push({ name: `${OUTLET_ROUTE_NAME}-create` });
};

const onDetailOutlet = (outlet: any) => {
  router.push({
    name: `${OUTLET_ROUTE_NAME}-detail`,
    params: { id: outlet.id },
  });
};

const onEditOutlet = (outlet: any) => {
  router.push({
    name: `${OUTLET_ROUTE_NAME}-edit`,
    params: { id: outlet.id },
  });
};

const removeOutlet = async (id: string) => {
  try {
    showLoading();
    const response = await deleteOutlet(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Outlet berhasil dihapus.',
      });
      fetchOutlets();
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

const onDeleteOutlet = (outlet: any) => {
  showConfirm({
    header: 'Hapus Outlet',
    message: `Apakah Anda yakin ingin menghapus outlet "${outlet?.name || ''}"?`,
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removeOutlet(outlet?.id);
    },
  });
};

onMounted(() => {
  fetchMerchant();
  fetchOutlets();
});

onUnmounted(() => {
  clearTimeout(searchDebounceTimer);
});
</script>
