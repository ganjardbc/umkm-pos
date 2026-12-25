<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-4">
      <div class="flex-1">
        <UiSearch
          v-model="form.search"
          type="search"
          placeholder="Cari merchant..."
          class="w-full"
          @input="search"
        />
      </div>
      <Button
        icon="pi pi-plus"
        label="Tambah Merchant"
        class="w-full md:w-[192px]"
        :disabled="!isCanCreate"
        @click="addMerchant"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat merchant..."
    />

    <div
      v-else-if="merchants.length === 0"
      class="flex flex-col items-center justify-center py-16 text-gray-400"
    >
      <i class="pi pi-inbox mb-3 text-4xl" />
      <p class="text-sm">Belum ada merchant.</p>
    </div>

    <div v-else class="space-y-4">
      <UiCard>
        <DataTable :value="merchants" dataKey="id" size="small" scrollable tableStyle="min-width: 45rem">
          <Column header="#">
            <template #body="{ index }">{{ getNoTable(index, pagination.page, pagination.rows) }}</template>
          </Column>
          <Column header="Nama">
            <template #body="{ data }">
              <div class="flex items-center gap-3">
                <img
                  v-if="data.logo"
                  :src="data.logo"
                  alt=""
                  class="w-10 h-10 rounded-lg object-cover shrink-0"
                />
                <div
                  v-else
                  class="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0"
                >
                  <i class="pi pi-image text-gray-400" />
                </div>
                <span class="font-semibold">{{ data.name }}</span>
              </div>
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
                  @click="onDetailMerchant(data)"
                />
                <Button
                  severity="secondary"
                  variant="outlined"
                  icon="pi pi-pencil"
                  size="small"
                  aria-label="Edit"
                  :disabled="!isCanUpdate"
                  @click="onEditMerchant(data)"
                />
                <Button
                  severity="secondary"
                  variant="outlined"
                  icon="pi pi-trash"
                  size="small"
                  aria-label="Hapus"
                  :disabled="!isCanDelete"
                  @click="onDeleteMerchant(data)"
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
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getNoTable, getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import { showLoading, hideLoading } from '@umkm-pos/ui/helpers/loading';
import { isHasPermission } from '@/helpers/auth.ts';
import { getListMerchants, deleteMerchants } from '@/modules/merchants/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/merchants/services/constants.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/merchants/services/rbac.ts';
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
const merchants = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

const fetchMerchants = async () => {
  try {
    loading.value = true;
    const payload = {
      page: pagination.value.page,
      limit: pagination.value.rows,
      ...(form.value.search ? { search: form.value.search } : {}),
    };
    const response = await getListMerchants(payload);
    const { data, meta } = response?.data?.data || {};

    merchants.value = data || [];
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
  fetchMerchants();
};

// Actions
const addMerchant = () => {
  router.push({ name: `${PREFIX_ROUTE_NAME}-create` });
};

const onDetailMerchant = (merchant: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: { id: merchant.id }
  });
};

const onEditMerchant = (merchant: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-edit`,
    params: { id: merchant.id }
  });
};

const onDeleteMerchant = (merchant: any) => {
  showConfirm({
    header: 'Hapus Merchant',
    message: 'Apakah Anda yakin ingin menghapus merchant ini?',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => {
      removeMerchant(merchant?.id);
    },
  });
};

// Delete Process
const removeMerchant = async (id: string) => {
  try {
    showLoading();

    const response = await deleteMerchants(id);
    const { success } = response?.data || {};
    if (success) {
      showToast({
        type: 'success',
        title: 'Berhasil',
        message: 'Merchant berhasil dihapus.'
      });
      fetchMerchants();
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

// Search
const form = ref({
  search: '',
});

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchMerchants();
  }, 300);
};

onMounted(() => {
  fetchMerchants();
});
</script>

<style scoped>
</style>
