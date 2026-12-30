<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col md:flex-row gap-3">
      <UiSearch
        v-model="form.search"
        type="search"
        placeholder="Cari nama atau nomor telepon..."
        class="w-full"
        @input="search"
      />
      <Button
        v-if="isCanCreate"
        icon="pi pi-plus"
        label="Tambah Pelanggan"
        class="w-full md:w-56 shrink-0"
        @click="openForm(null)"
      />
    </div>

    <UiLoading
      v-if="loading"
      message="Memuat pelanggan..."
    />

    <UiEmptyState
      v-else-if="customers.length === 0 && !form.search"
      icon="pi pi-users"
      title="Belum ada pelanggan"
      description="Simpan data pelanggan untuk memantau riwayat belanja dan mempercepat transaksi di kasir."
    >
      <template #actions>
        <Button
          v-if="isCanCreate"
          icon="pi pi-plus"
          label="Tambah Pelanggan"
          size="small"
          @click="openForm(null)"
        />
      </template>
    </UiEmptyState>

    <UiEmptyState
      v-else-if="customers.length === 0"
      icon="pi pi-search"
      title="Pelanggan tidak ditemukan"
      description="Coba kata kunci lain atau hapus pencarian."
    >
      <template #actions>
        <Button
          severity="secondary"
          variant="outlined"
          label="Hapus Pencarian"
          size="small"
          @click="resetSearch"
        />
      </template>
    </UiEmptyState>

    <div
      v-else
      class="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      <UiCard
        v-for="customer in customers"
        :key="customer.id"
        class="cursor-pointer transition-shadow hover:shadow-md"
        @click="openDetail(customer.id)"
      >
        <div class="flex flex-col h-full justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <Avatar
              :label="customer.name?.charAt(0)?.toUpperCase() || '?'"
              shape="circle"
              class="shrink-0 w-10! h-10! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
            />
            <div class="min-w-0 flex-1 space-y-0.5">
              <h2 class="truncate text-sm font-semibold text-gray-900 dark:text-gray-50">
                {{ customer.name }}
              </h2>
              <p class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 truncate">
                <i class="pi pi-phone text-[11px]!" />
                <span>{{ customer.phone || 'Tanpa nomor telepon' }}</span>
              </p>
              <p
                v-if="customer.note"
                class="pt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2"
              >
                {{ customer.note }}
              </p>
            </div>
          </div>

          <div
            class="flex items-center justify-end gap-1 pt-2 border-t border-gray-100 dark:border-gray-800"
            @click.stop
          >
            <Button
              icon="pi pi-history"
              label="Riwayat"
              severity="secondary"
              variant="text"
              size="small"
              @click="openDetail(customer.id)"
            />
            <Button
              v-if="isCanUpdate"
              icon="pi pi-pencil"
              label="Ubah"
              severity="secondary"
              variant="text"
              size="small"
              @click="openForm(customer)"
            />
            <Button
              v-if="isCanDelete"
              icon="pi pi-trash"
              severity="danger"
              variant="text"
              size="small"
              aria-label="Hapus"
              @click="onDelete(customer)"
            />
          </div>
        </div>
      </UiCard>
    </div>

    <UiPagination
      v-model="pagination"
      @page="onPageChange"
    />

    <CustomerFormDialog
      v-model:visibility="showForm"
      :customer="editing"
      @saved="fetchCustomers"
    />
    <CustomerDetailDialog
      v-model:visibility="showDetail"
      :customer-id="detailId"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast, showConfirm } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { CREATE, UPDATE, DELETE } from '@/modules/customers/services/rbac.ts';
import { deleteCustomer, getListCustomers } from '@/modules/customers/services/api.ts';
import CustomerFormDialog from '@/modules/customers/components/CustomerFormDialog.vue';
import CustomerDetailDialog from '@/modules/customers/components/CustomerDetailDialog.vue';

const isCanCreate = computed(() => isHasPermission(CREATE));
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanDelete = computed(() => isHasPermission(DELETE));

const loading = ref(false);
const customers = ref<any[]>([]);
const pagination = ref({ page: 1, pageCount: 0, rows: 12, totalRecords: 0 });
const form = ref({ search: '' });

const fetchCustomers = async () => {
  try {
    loading.value = true;
    const response = await getListCustomers({
      page: pagination.value.page,
      limit: pagination.value.rows,
      ...(form.value.search && { search: form.value.search }),
    });
    const { data, meta } = response?.data?.data || {};
    customers.value = data || [];
    pagination.value.totalRecords = meta?.total || 0;
    pagination.value.pageCount = meta?.totalPages || 0;
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Gagal memuat pelanggan.' });
  } finally {
    loading.value = false;
  }
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchCustomers();
};

let searchTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchCustomers();
  }, 300);
};

const resetSearch = () => {
  form.value.search = '';
  pagination.value.page = 1;
  fetchCustomers();
};

const showForm = ref(false);
const editing = ref<any>(null);
const openForm = (customer: any) => {
  editing.value = customer;
  showForm.value = true;
};

const showDetail = ref(false);
const detailId = ref<string | null>(null);
const openDetail = (id: string) => {
  detailId.value = id;
  showDetail.value = true;
};

const onDelete = (customer: any) => {
  showConfirm({
    header: 'Hapus Pelanggan',
    message: `Hapus ${customer.name}? Transaksi lama tetap tersimpan.`,
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: async () => {
      try {
        await deleteCustomer(customer.id);
        showToast({ type: 'success', title: 'Berhasil', message: 'Pelanggan dihapus.' });
        fetchCustomers();
      } catch (error) {
        showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Gagal menghapus.' });
      }
    },
  });
};

onMounted(fetchCustomers);
</script>
