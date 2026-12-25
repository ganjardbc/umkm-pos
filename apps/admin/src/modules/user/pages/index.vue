<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari pengguna..."
          class="w-full"
          @input="search"
        />
      </div>
      <Select
        v-model="form.merchant_id"
        :options="merchantOptions"
        optionLabel="name"
        optionValue="id"
        placeholder="Semua merchant"
        filter
        showClear
        class="w-full md:w-64"
        :loading="loadingMerchants"
        @change="search"
      />
      <Button
        icon="pi pi-plus"
        label="Tambah Pengguna"
        class="w-full md:w-[192px]"
        :disabled="!isCanCreate"
        @click="onAddUser"
      />
    </div>

    <!-- Loading state -->
    <UiLoading v-if="loading" message="Memuat pengguna..." />

    <!-- Empty state -->
    <div
      v-else-if="users.length === 0"
      class="flex flex-col items-center justify-center py-16 text-gray-400"
    >
      <i class="pi pi-users mb-3 text-4xl" />
      <p class="text-sm">Belum ada pengguna.</p>
    </div>

    <!-- Card grid -->
    <UiCard v-else>
      <DataTable :value="users" dataKey="id" size="small" scrollable tableStyle="min-width: 45rem">
        <Column header="#">
          <template #body="{ index }">{{ getNoTable(index, pagination.page, pagination.rows) }}</template>
        </Column>
        <Column header="Nama">
          <template #body="{ data }">
            <div class="flex items-center gap-3">
              <img
                v-if="data.avatar"
                :src="data.avatar"
                alt=""
                class="w-10 h-10 rounded-full object-cover shrink-0"
              />
              <div
                v-else
                class="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0"
              >
                <i class="pi pi-user text-gray-400" />
              </div>
              <span class="font-semibold">{{ data.name }}</span>
            </div>
          </template>
        </Column>
        <Column header="Email">
          <template #body="{ data }">{{ data.email }}</template>
        </Column>
        <Column header="Merchant">
          <template #body="{ data }">{{ data.merchants?.name || '-' }}</template>
        </Column>
        <Column header="Status">
          <template #body="{ data }">
            <Tag
              :value="data.is_active ? 'Aktif' : 'Tidak Aktif'"
              :severity="data.is_active ? 'success' : 'danger'"
              class="text-xs!"
            />
          </template>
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
                @click="onDetailUser(data)"
              />
              <Button
                severity="secondary"
                variant="outlined"
                icon="pi pi-pencil"
                size="small"
                aria-label="Edit"
                :disabled="!isCanUpdate"
                @click="onEditUser(data)"
              />
              <Button
                severity="secondary"
                variant="outlined"
                icon="pi pi-trash"
                size="small"
                aria-label="Nonaktifkan"
                :disabled="!isCanDelete || !data.is_active"
                @click="onDeleteUser(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </UiCard>

    <!-- Pagination (unchanged) -->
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
import { getListUser, deactivateUser } from '@/modules/user/services/api.ts';
import { useMerchantOptions } from '@/modules/merchants/helpers/composables.ts';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/user/services/constants.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/user/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';

const router = useRouter();

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Merchant filter
const {
  merchantOptions,
  loadingMerchants,
  fetchMerchantOptions,
} = useMerchantOptions();

// Fetch Data
const loading = ref(false);
const users = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchUser = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      search: form.value.search || undefined,
      merchant_id: form.value.merchant_id || undefined,
    }
    const response = await getListUser(payload);
    const { data, meta } = response?.data?.data || {};

    users.value = data;
    pagination.value.totalRecords = meta?.total;
    pagination.value.pageCount = meta?.totalPages;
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
  fetchUser();
};

// Actions
const onAddUser = () => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-create`
  });
};

const onDetailUser = (user: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: {
      id: user.id
    }
  });
};

const onEditUser = (user: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: user.id
    }
  });
};

// Delete Process
const deleteUser = async (id: string) => {
  try {
    showLoading();

    const response = await deactivateUser(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Pengguna berhasil dinonaktifkan.'
      });
      fetchUser();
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

const onDeleteUser = (user: any) => {
  showConfirm({
    header: 'Nonaktifkan Pengguna',
    message: 'Apakah Anda yakin ingin menonaktifkan pengguna ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Nonaktifkan',
    type: 'warn',
    accept: () => {
      deleteUser(user.id);
    },
  });
};

// Search & Filter
const form = ref<{ search: string; merchant_id: string | null }>({
  search: '',
  merchant_id: null,
});

const search = useDebounce(() => {
  pagination.value.page = 1;
  fetchUser();
}, 400);

onMounted(() => {
  fetchUser();
  fetchMerchantOptions();
});
</script>

<style scoped>
</style>
