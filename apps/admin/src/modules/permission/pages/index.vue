<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari permission..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        icon="pi pi-plus"
        label="Tambah Permission"
        class="w-full md:w-56"
        :disabled="!isCanCreate"
        @click="addPermission"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat permission..."
    />

    <UiEmptyState
      v-else-if="permissions.length === 0"
      icon="pi pi-key"
      title="Belum ada permission"
      description="Tidak ada permission yang ditemukan."
    />

    <UiCard v-else>
      <DataTable :value="permissions" dataKey="id" size="small" scrollable tableStyle="min-width: 45rem">
        <Column header="#">
          <template #body="{ index }">{{ getNoTable(index, pagination.page, pagination.rows) }}</template>
        </Column>
        <Column header="Kode" bodyClass="font-semibold">
          <template #body="{ data }">{{ data.code }}</template>
        </Column>
        <Column header="Deskripsi">
          <template #body="{ data }">{{ data.description || '-' }}</template>
        </Column>
        <Column header="Dibuat Pada" bodyClass="whitespace-nowrap">
          <template #body="{ data }">{{ formatDateTime(data.created_at) }}</template>
        </Column>
        <Column header="Aksi">
          <template #body="{ data }">
            <div class="flex gap-2">
              <Button
                severity="secondary"
                variant="outlined"
                icon="pi pi-trash"
                size="small"
                aria-label="Hapus"
                :disabled="!isCanDelete"
                @click="onDeletePermission(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </UiCard>

    <UiPagination
      v-model="pagination"
      class="px-0!"
      @page="onPageChange"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getNoTable, getErrorMessage, formatDateTime, useDebounce } from '@umkm-pos/ui/helpers/utils';
import { getListPermission, deletePermission } from '@/modules/permission/services/api.ts';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/permission/services/constants.ts';
import { CREATE, DELETE } from '@/modules/permission/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

interface PermissionItem {
  id: string;
  code: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
}

const router = useRouter();

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Fetch Data
const loading = ref(false);
const permissions = ref<PermissionItem[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchPermission = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      search: form.value.search.trim() || undefined,
    };
    const response = await getListPermission(payload);
    const { data, meta } = response?.data?.data || {};

    permissions.value = data || [];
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
  fetchPermission();
};

// Actions
const addPermission = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-create`,
  });
};

// Delete Process
const removePermission = async (id: string) => {
  try {
    showLoading();

    const response = await deletePermission(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Permission berhasil dihapus.'
      });
      fetchPermission();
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

const onDeletePermission = (permission: PermissionItem) => {
  showConfirm({
    header: 'Hapus Permission',
    message: 'Apakah Anda yakin ingin menghapus permission ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removePermission(permission?.id);
    },
  });
};

// Search
const form = ref({
  search: '',
});

const search = useDebounce(() => {
  pagination.value.page = 1;
  fetchPermission();
}, 400);

onMounted(() => {
  fetchPermission();
});
</script>

<style scoped>
</style>
