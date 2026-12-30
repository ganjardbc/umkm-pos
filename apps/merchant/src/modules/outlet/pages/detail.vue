<template>
  <div class="max-w-3xl mx-auto space-y-5">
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
          Detail Outlet
        </h1>
      </div>

      <div v-if="outletDetail" class="flex items-center gap-2">
        <Button
          icon="pi pi-qrcode"
          label="QR Outlet"
          size="small"
          severity="secondary"
          variant="outlined"
          @click="showQrModal = true"
        />
        <Button
          v-if="isCanUpdate"
          icon="pi pi-pencil"
          label="Ubah Outlet"
          size="small"
          @click="onEdit"
        />
      </div>
    </div>

    <UiLoading v-if="loading" message="Memuat outlet..." />

    <template v-else-if="outletDetail">
      <!-- Hero Identity -->
      <div class="flex items-center justify-between gap-4 px-1 py-1">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
              {{ outletDetail.name }}
            </h2>
            <Tag
              :value="outletDetail.is_active ? 'Aktif' : 'Tidak Aktif'"
              :severity="outletDetail.is_active ? 'success' : 'danger'"
            />
          </div>
          <p class="text-sm text-gray-500 dark:text-gray-400 truncate">
            {{ outletDetail.merchants?.name || 'Outlet' }}
          </p>
        </div>

        <Avatar
          :image="outletDetail.logo || undefined"
          :label="outletDetail.logo ? undefined : outletDetail.name?.charAt(0)?.toUpperCase()"
          shape="circle"
          class="outlet-logo shrink-0 w-17! h-17! text-2xl! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
        />
      </div>

      <!-- Informasi Outlet -->
      <UiCard>
        <div class="space-y-1">
          <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Informasi Outlet
          </h3>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <div class="flex items-start gap-3 py-2.5 first:pt-1">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 flex items-center justify-center mt-0.5">
                <i class="pi pi-map-marker text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Lokasi</div>
                <div class="text-sm font-medium text-gray-900 dark:text-gray-50 break-words">
                  {{ outletDetail.location || '-' }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 py-2.5">
              <div class="w-9 h-9 shrink-0 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center">
                <i class="pi pi-key text-sm!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">Kode Rahasia Tamu</div>
                <div class="text-sm font-mono font-medium text-gray-900 dark:text-gray-50 truncate">
                  {{ outletDetail.guest_session_secret || '-' }}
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
                  {{ formatDateTime(outletDetail.updated_at || outletDetail.created_at) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Meja Outlet -->
      <UiCard>
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Meja Outlet ({{ tables.length }})
            </h3>
            <Button
              v-if="isCanUpdate"
              icon="pi pi-plus"
              label="Tambah Meja"
              size="small"
              severity="secondary"
              variant="outlined"
              @click="openCreateTable"
            />
          </div>

          <UiEmptyState
            v-if="tables.length === 0"
            icon="pi pi-th-large"
            title="Belum ada meja"
            description="Tambahkan meja untuk mendukung pemesanan mandiri pelanggan via QR."
            class="py-6!"
          />

          <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
            <div
              v-for="table in tables"
              :key="table.id"
              class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 shrink-0 rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center font-bold text-xs">
                  {{ table.code }}
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                      {{ table.name }}
                    </span>
                    <Tag
                      :value="table.is_active ? 'Aktif' : 'Nonaktif'"
                      :severity="table.is_active ? 'success' : 'secondary'"
                      class="text-[10px]!"
                    />
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400">
                    Kapasitas {{ table.capacity || '-' }} orang
                  </div>
                </div>
              </div>

              <div v-if="isCanUpdate" class="flex items-center gap-1 shrink-0">
                <Button
                  icon="pi pi-pencil"
                  size="small"
                  text
                  rounded
                  severity="secondary"
                  aria-label="Ubah meja"
                  @click="openEditTable(table)"
                />
                <Button
                  icon="pi pi-trash"
                  size="small"
                  text
                  rounded
                  severity="danger"
                  aria-label="Hapus meja"
                  @click="removeTable(table.id)"
                />
              </div>
            </div>
          </div>
        </div>
      </UiCard>
    </template>
  </div>

  <CustomerQrModal
    v-model:visible="showQrModal"
    :outlet="outletDetail"
  />

  <TableFormModal
    v-model:visible="showTableDialog"
    :outlet-id="outletID"
    :table="editingTable"
    @saved="fetchTables"
  />
</template>
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { isHasPermission } from '@/helpers/auth.ts';
import { deleteOutletTable, getDetailOutlet, getOutletTables } from '@/modules/outlet/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/outlet/services/constants.ts';
import { UPDATE } from '@/modules/outlet/services/rbac.ts';
import CustomerQrModal from '@/modules/outlet/components/CustomerQrModal.vue';
import TableFormModal from '@/modules/outlet/components/TableFormModal.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const route = useRoute();
const router = useRouter();
const outletID = computed(() => route.params.id as string);
const showQrModal = ref(false);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));

// Fetch Detail
const loading = ref(true);
const outletDetail = ref<any>(null);
const tables = ref<any[]>([]);
const showTableDialog = ref(false);
const editingTable = ref<any>(null);

const fetchDetail = async () => {
  loading.value = true;
  try {
    const response = await getDetailOutlet(outletID.value);
    const { data } = response?.data || {};

    outletDetail.value = data || null;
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

const fetchTables = async () => {
  try {
    const response = await getOutletTables(outletID.value);
    tables.value = response?.data?.data || [];
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat meja.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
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
      id: outletID.value,
    },
  });
};

const openCreateTable = () => {
  editingTable.value = null;
  showTableDialog.value = true;
};

const openEditTable = (table: any) => {
  editingTable.value = table;
  showTableDialog.value = true;
};

const removeTable = async (id: string) => {
  try {
    await deleteOutletTable(outletID.value, id);
    fetchTables();
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menghapus meja.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
};

onMounted(() => {
  fetchDetail();
  fetchTables();
});
</script>

<style scoped>
.outlet-logo:deep(img) {
  object-fit: cover;
}
</style>
