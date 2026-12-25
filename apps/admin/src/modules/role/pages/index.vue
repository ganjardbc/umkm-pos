<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1 min-w-0">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari role..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        icon="pi pi-plus"
        label="Tambah Role"
        class="w-full md:w-[192px]"
        :disabled="!isCanCreate"
        @click="addRole"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat role..."
    />

    <div v-else-if="roles.length === 0" class="flex flex-col items-center justify-center py-16 text-gray-400">
      <i class="pi pi-inbox mb-3 text-4xl" />
      <p class="text-sm">Belum ada role.</p>
    </div>

    <UiCard v-else>
      <DataTable :value="roles" dataKey="id" size="small" scrollable tableStyle="min-width: 45rem">
        <Column header="#">
          <template #body="{ index }">{{ getNoTable(index, pagination.page, pagination.rows) }}</template>
        </Column>
        <Column header="Nama" bodyClass="font-semibold">
          <template #body="{ data }">{{ data.name || '-' }}</template>
        </Column>
        <Column header="Deskripsi">
          <template #body="{ data }">{{ data.description || '-' }}</template>
        </Column>
        <Column header="Total Hak Akses">
          <template #body="{ data }">{{ data.role_permissions?.length || 0 }}</template>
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
                icon="pi pi-eye"
                size="small"
                aria-label="Detail"
                @click="onDetailRole(data)"
              />
              <Button
                severity="secondary"
                variant="outlined"
                icon="pi pi-pencil"
                size="small"
                aria-label="Edit"
                :disabled="!isCanUpdate"
                @click="onEditRole(data)"
              />
              <Button
                severity="secondary"
                variant="outlined"
                icon="pi pi-trash"
                size="small"
                aria-label="Hapus"
                :disabled="!isCanDelete"
                @click="onDeleteRole(data)"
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
import type { RoleDetail } from '@/modules/role/services/types.ts';
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getNoTable, getErrorMessage, formatDateTime, useDebounce } from '@umkm-pos/ui/helpers/utils';
import { getListRole, deleteRole } from '@/modules/role/services/api.ts';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { isHasPermission } from '@/helpers/auth.ts';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { PREFIX_ROUTE_NAME } from '@/modules/role/services/constants.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/role/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const router = useRouter();

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Fetch Data
const loading = ref(false);
const roles = ref<RoleDetail[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchRole = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      search: form.value.search || undefined,
    };
    const response = await getListRole(payload);
    const { data, meta } = response?.data?.data || {};

    roles.value = data || [];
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
  fetchRole();
};

// Actions
const addRole = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-create`,
  });
};

const onDetailRole = (role: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: {
      id: role?.id,
    },
  });
};

const onEditRole = (role: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: role?.id,
    },
  });
};

// Delete Process
const removeRole = async (id: string) => {
  try {
    showLoading();

    const response = await deleteRole(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Role berhasil dihapus.',
      });
      fetchRole();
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

const onDeleteRole = (role: any) => {
  showConfirm({
    header: 'Hapus Role',
    message: 'Apakah Anda yakin ingin menghapus role ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removeRole(role?.id);
    },
  });
};

// Search
const form = ref({
  search: '',
});

const search = useDebounce(() => {
  pagination.value.page = 1;
  fetchRole();
}, 400);

onMounted(() => {
  fetchRole();
});
</script>

<style scoped>
</style>
