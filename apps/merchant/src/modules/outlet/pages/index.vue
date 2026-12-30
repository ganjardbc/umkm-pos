<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari outlet..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        v-if="isCanCreate"
        icon="pi pi-plus"
        label="Tambah Outlet"
        class="w-full md:w-48"
        @click="addOutlet"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat outlet..."
    />

    <UiEmptyState
      v-else-if="outlets.length === 0"
      icon="pi pi-building"
      :title="hasSearch ? 'Outlet tidak ditemukan' : 'Belum ada outlet'"
      :description="hasSearch ? 'Ubah pencarian.' : 'Tambahkan outlet untuk mulai beroperasi.'"
    />

    <div v-else class="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard
        v-for="outlet in outlets"
        :key="outlet.id"
        class="relative overflow-hidden cursor-pointer transition-shadow hover:shadow-md!"
        @click="onDetailOutlet(outlet)"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <img
              v-if="outlet.logo"
              :src="outlet.logo"
              alt=""
              class="w-12 h-12 rounded-lg object-cover shrink-0"
            />
            <div
              v-else
              class="w-12 h-12 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0"
            >
              <i class="pi pi-building text-lg text-gray-400" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                {{ outlet.name }}
              </p>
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

        <template v-if="isCanUpdate || isCanDelete">
          <Divider class="my-0!" />

          <div class="flex items-center justify-end gap-2" @click.stop>
            <Button
              v-if="isCanUpdate"
              severity="secondary"
              variant="outlined"
              icon="pi pi-pencil"
              label="Ubah"
              size="small"
              @click="onEditOutlet(outlet)"
            />
            <Button
              v-if="isCanDelete"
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
      v-model="pagination"
      class="px-0!"
      @page="onPageChange"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { getListOutlet, deleteOutlet } from '@/modules/outlet/services/api.ts';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/outlet/services/constants.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/outlet/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const router = useRouter();

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Fetch Data
const loading = ref(false);
const outlets = ref<any[]>([]);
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

const fetchOutlet = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      ...(form.value.search && { search: form.value.search }),
    };
    const response = await getListOutlet(payload);
    const { data, meta } = response?.data?.data || {};

    outlets.value = data || [];
    pagination.value.totalRecords = meta?.total || 0;
    pagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    console.log(error);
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
  fetchOutlet();
};

// Actions
const addOutlet = () => {
  router.push({ name: `${PREFIX_ROUTE_NAME}-create` });
};

const onDetailOutlet = (outlet: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: { id: outlet.id },
  });
};

const onEditOutlet = (outlet: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: { id: outlet.id },
  });
};

// Delete Process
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
      fetchOutlet();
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
    message: 'Apakah Anda yakin ingin menghapus outlet ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removeOutlet(outlet?.id);
    },
  });
};

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchOutlet();
  }, 300);
};

onMounted(() => {
  fetchOutlet();
});

onUnmounted(() => {
  clearTimeout(searchDebounceTimer);
});
</script>

<style scoped>
</style>
