<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="flex-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">Supplier</h1>
      <Button v-if="canCreate" label="Tambah" icon="pi pi-plus" size="small" @click="openForm(null)" />
    </div>

    <UiSearch
      v-model="search"
      type="search"
      placeholder="Cari nama atau nomor telepon..."
      class="w-full"
      @input="onSearch"
    />

    <UiLoading v-if="loading" message="Memuat supplier..." />

    <UiEmptyState
      v-else-if="!suppliers.length"
      icon="pi pi-truck"
      :title="search ? 'Supplier tidak ditemukan' : 'Belum ada supplier'"
      :description="search ? 'Coba kata kunci lain.' : 'Simpan supplier untuk mencatat pembelian tempo dan utangnya.'"
    />

    <UiCard v-else>
      <ul class="divide-y divide-gray-100 dark:divide-gray-700">
        <li v-for="item in suppliers" :key="item.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">{{ item.name }}</span>
              <Tag v-if="!item.is_active" value="Nonaktif" severity="secondary" />
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
              {{ [item.phone, item.note].filter(Boolean).join(' · ') || 'Tanpa nomor telepon' }}
            </div>
            <div v-if="debts.get(item.id)" class="text-xs text-gray-700 dark:text-gray-200">
              Utang {{ formatCash(debts.get(item.id)!.debt) }}
              <span v-if="debts.get(item.id)!.overdue" class="font-medium text-red-600 dark:text-red-400">
                · {{ formatCash(debts.get(item.id)!.overdue) }} lewat jatuh tempo
              </span>
            </div>
          </div>
          <template v-if="canCreate">
            <Button
              icon="pi pi-pencil"
              severity="secondary"
              variant="text"
              size="small"
              :aria-label="`Ubah ${item.name}`"
              @click="openForm(item)"
            />
            <Button
              :icon="item.is_active ? 'pi pi-ban' : 'pi pi-check-circle'"
              :severity="item.is_active ? 'danger' : 'success'"
              variant="text"
              size="small"
              :aria-label="`${item.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${item.name}`"
              @click="toggle(item)"
            />
          </template>
        </li>
      </ul>
    </UiCard>

    <UiPagination v-model="pagination" @page="onPageChange" />

    <SupplierFormDialog v-model:visible="showForm" :supplier="editing" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import {
  getPayables,
  getSuppliers,
  updateSupplier,
  type Payables,
  type Supplier,
} from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';
import { CREATE } from '@/modules/purchase/services/rbac.ts';
import SupplierFormDialog from '@/modules/purchase/components/SupplierFormDialog.vue';

const router = useRouter();
const outlet = getOutlet();
const canCreate = isHasPermission(CREATE);

const loading = ref(true);
const search = ref('');
const suppliers = ref<Supplier[]>([]);
// What this outlet owes, by supplier.
const debts = ref(new Map<string | null, Payables['suppliers'][number]>());
const pagination = ref({ page: 1, pageCount: 0, rows: 20, totalRecords: 0 });

const showForm = ref(false);
const editing = ref<Supplier | null>(null);
const openForm = (supplier: Supplier | null) => {
  editing.value = supplier;
  showForm.value = true;
};

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

let latest = 0;
const load = async () => {
  const request = ++latest;
  try {
    const { data, meta } = await getSuppliers({
      page: pagination.value.page,
      limit: pagination.value.rows,
      search: search.value.trim() || undefined,
    });
    // Something else was typed while this was loading.
    if (request !== latest) return;
    suppliers.value = data;
    pagination.value.totalRecords = meta.total;
    pagination.value.pageCount = meta.totalPages;
  } catch (error) {
    if (request === latest) fail(error, 'Supplier gagal dimuat');
  } finally {
    if (request === latest) loading.value = false;
  }
};

let timer: ReturnType<typeof setTimeout>;
const onSearch = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    pagination.value.page = 1;
    load();
  }, 300);
};

const onPageChange = (event: { page: number }) => {
  pagination.value.page = event.page + 1;
  load();
};

// Reversible, so no confirmation.
const toggle = async (item: Supplier) => {
  try {
    await updateSupplier(item.id, { is_active: !item.is_active });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: item.is_active ? 'Supplier dinonaktifkan' : 'Supplier diaktifkan',
    });
    await load();
  } catch (error) {
    fail(error, 'Supplier gagal diubah');
  }
};

onMounted(() => {
  load();
  getPayables(outlet.id)
    .then(({ suppliers: owed }) => (debts.value = new Map(owed.map((s) => [s.supplier_id, s]))))
    .catch((error) => fail(error, 'Utang gagal dimuat'));
});
</script>
