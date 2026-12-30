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
      <Button
        v-if="isCanCreate"
        icon="pi pi-plus"
        label="Tambah Pengguna"
        class="w-full md:w-[192px]"
        @click="onAddUser"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat pengguna..." />

    <UiEmptyState
      v-else-if="users.length === 0"
      icon="pi pi-users"
      :title="hasSearch ? 'Pengguna tidak ditemukan' : 'Belum ada pengguna'"
      :description="hasSearch ? 'Ubah pencarian.' : 'Tambahkan staf dan atur perannya per outlet.'"
    />

    <div v-else class="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard
        v-for="user in users"
        :key="user.id"
        class="relative overflow-hidden cursor-pointer transition-shadow hover:shadow-md!"
        @click="onDetailUser(user)"
      >
        <div class="flex items-center gap-3">
          <img
            v-if="user.avatar"
            :src="user.avatar"
            alt=""
            class="w-10 h-10 rounded-full object-cover shrink-0"
          />
          <div
            v-else
            class="w-10 h-10 rounded-full bg-gray-100 dark:bg-dark flex items-center justify-center shrink-0"
          >
            <i class="pi pi-user text-sm text-gray-400" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
              {{ user.name }}
            </p>
            <p class="truncate text-xs text-slate-400">
              {{ user.email }}
            </p>
          </div>
          <Tag
            :value="user.is_active ? 'Aktif' : 'Tidak Aktif'"
            :severity="user.is_active ? 'success' : 'danger'"
            class="capitalize text-xs! shrink-0"
          />
        </div>

        <template v-if="isCanUpdate || (isCanDelete && user.is_active)">
          <Divider class="my-0!" />

          <div class="flex gap-2 justify-end" @click.stop>
            <Button
              v-if="isCanUpdate"
              severity="secondary"
              variant="outlined"
              icon="pi pi-pencil"
              label="Ubah"
              size="small"
              @click="onEditUser(user)"
            />
            <Button
              v-if="isCanDelete && user.is_active"
              severity="danger"
              variant="outlined"
              icon="pi pi-ban"
              label="Nonaktifkan"
              size="small"
              @click="onDeleteUser(user)"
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
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage, useDebounce } from '@umkm-pos/ui/helpers/utils';
import { getListUser, deactivateUser } from '@/modules/user/services/api.ts';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/user/services/constants.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/user/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const router = useRouter();

// RBAC
const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

// Fetch Data
const loading = ref(false);
const users = ref<any[]>([]);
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

const fetchUser = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      search: form.value.search || undefined,
    };
    const response = await getListUser(payload);
    const { data, meta } = response?.data?.data || {};

    users.value = data || [];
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
    name: `${PREFIX_ROUTE_NAME}-create`,
  });
};

const onDetailUser = (user: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: {
      id: user.id,
    },
  });
};

const onEditUser = (user: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: {
      id: user.id,
    },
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
        message: 'Pengguna berhasil dinonaktifkan.',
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

const search = useDebounce(() => {
  pagination.value.page = 1;
  fetchUser();
}, 400);

onMounted(() => {
  fetchUser();
});
</script>

<style scoped>
</style>
