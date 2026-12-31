<template>
  <div class="w-full space-y-5">
    <!-- Top Bar -->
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

      <div v-if="outletDetail && isCanUpdate" class="flex items-center gap-2">
        <Button
          icon="pi pi-pencil"
          label="Ubah Outlet"
          size="small"
          @click="onEdit"
        />
      </div>
    </div>

    <UiLoading v-if="loading" message="Memuat outlet..." />

    <template v-else-if="outletDetail">
      <!-- 2-Column Layout -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <!-- Main Column (Left) -->
        <div class="lg:col-span-2 space-y-5 min-w-0">
          <!-- Hero Identity + KPI Strip -->
          <UiCard class="overflow-hidden">
            <div class="space-y-4">
              <div class="flex items-start gap-4">
                <UiLazyImage
                  :src="outletDetail.logo"
                  :alt="outletDetail.name"
                  :fallback-text="outletDetail.name?.charAt(0)?.toUpperCase()"
                  class="w-16 h-16 shrink-0 rounded-2xl bg-primary-50! text-primary dark:bg-primary-900! dark:text-primary-200 ring-1 ring-gray-200/80 dark:ring-white/10"
                  text-class="text-2xl font-extrabold"
                />

                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
                      {{ outletDetail.name }}
                    </h2>
                    <Tag
                      :value="outletDetail.is_active ? 'Aktif' : 'Tidak Aktif'"
                      :severity="outletDetail.is_active ? 'success' : 'danger'"
                      class="text-xs!"
                    />
                  </div>
                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                    <span v-if="outletDetail.merchants?.name" class="inline-flex items-center gap-1">
                      <i class="pi pi-shop text-[11px]!" />
                      <span>{{ outletDetail.merchants.name }}</span>
                    </span>
                    <span v-if="outletDetail.slug" class="font-mono bg-gray-100 dark:bg-dark px-2 py-0.5 rounded-md text-[11px]">
                      {{ outletDetail.slug }}
                    </span>
                  </div>
                  <p v-if="outletDetail.location" class="flex items-start gap-1.5 text-sm text-gray-600 dark:text-gray-300 pt-0.5">
                    <i class="pi pi-map-marker text-xs! text-amber-500 mt-1 shrink-0" />
                    <span class="break-words">{{ outletDetail.location }}</span>
                  </p>
                </div>
              </div>

              <!-- Quick Operational Summary -->
              <div class="grid grid-cols-3 gap-2.5 pt-3 border-t border-gray-100 dark:border-white/10">
                <div class="rounded-xl bg-gray-50 dark:bg-dark px-3 py-2.5">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">Meja Aktif</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50">
                    {{ activeTablesCount }} / {{ tables.length }}
                  </div>
                </div>
                <div class="rounded-xl bg-gray-50 dark:bg-dark px-3 py-2.5">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">Mode Kasir</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ cashSessionLabel }}
                  </div>
                </div>
                <div class="rounded-xl bg-gray-50 dark:bg-dark px-3 py-2.5">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">Lacak Pesanan</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ outletDetail.order_tracking_enabled === false ? 'Nonaktif' : 'Aktif' }}
                  </div>
                </div>
                <div class="rounded-xl bg-gray-50 dark:bg-dark px-3 py-2.5">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">Tutup Otomatis</div>
                  <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ outletDetail.auto_close_time || 'Nonaktif' }}
                  </div>
                </div>
              </div>
            </div>
          </UiCard>

          <!-- Informasi & Operasional Outlet -->
          <UiCard>
            <div class="space-y-1">
              <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
                Informasi &amp; Operasional
              </h3>
              <div class="divide-y divide-gray-100 dark:divide-white/10">
                <div class="flex items-center gap-3 py-3 first:pt-1">
                  <div class="w-9 h-9 shrink-0 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center">
                    <i class="pi pi-key text-sm!" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs text-gray-500 dark:text-gray-400">Kode Rahasia Tamu</div>
                    <div class="text-sm font-mono font-semibold text-gray-900 dark:text-gray-50 truncate">
                      {{ outletDetail.guest_session_secret || 'Belum diatur' }}
                    </div>
                  </div>
                  <Button
                    v-if="outletDetail.guest_session_secret"
                    :icon="secretCopied ? 'pi pi-check' : 'pi pi-copy'"
                    size="small"
                    text
                    rounded
                    :severity="secretCopied ? 'success' : 'secondary'"
                    aria-label="Salin kode rahasia"
                    title="Salin kode rahasia"
                    @click="copySecret"
                  />
                </div>

                <div class="flex items-center gap-3 py-3">
                  <div class="w-9 h-9 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center">
                    <i class="pi pi-wallet text-sm!" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs text-gray-500 dark:text-gray-400">Batas Kas Keluar Harian</div>
                    <div class="text-sm font-medium text-gray-900 dark:text-gray-50">
                      {{ cashOutLimitLabel }}
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-3 py-3 last:pb-0">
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
            <div class="space-y-3.5">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2">
                  <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Meja Outlet
                  </h3>
                  <span class="rounded-full bg-gray-100 dark:bg-dark px-2 py-0.5 text-[11px] font-bold text-gray-600 dark:text-gray-300">
                    {{ tables.length }}
                  </span>
                </div>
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

              <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  v-for="table in tables"
                  :key="table.id"
                  class="flex items-center justify-between gap-3 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-dark p-3 transition-colors hover:border-gray-300 dark:hover:border-white/20"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <div
                      class="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-xs"
                      :class="
                        table.is_active
                          ? 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
                          : 'bg-gray-200/70 text-gray-500 dark:bg-white/5 dark:text-gray-400'
                      "
                    >
                      {{ table.code }}
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                          {{ table.name }}
                        </span>
                        <span
                          class="w-1.5 h-1.5 rounded-full shrink-0"
                          :class="table.is_active ? 'bg-emerald-500' : 'bg-gray-400'"
                          :title="table.is_active ? 'Aktif' : 'Nonaktif'"
                        />
                      </div>
                      <div class="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        <i class="pi pi-users text-[11px]!" />
                        <span>{{ table.capacity || '-' }} orang</span>
                      </div>
                    </div>
                  </div>

                  <div v-if="isCanUpdate" class="flex items-center gap-0.5 shrink-0">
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
                      @click="confirmRemoveTable(table)"
                    />
                  </div>
                </div>
              </div>
            </div>
          </UiCard>
        </div>

        <!-- Side Column (Right — Sticky Inline QR) -->
        <div class="lg:col-span-1 lg:sticky lg:top-[80px] min-w-0">
          <OutletQrCard
            :outlet="outletDetail"
            @expand="showQrModal = true"
          />
        </div>
      </div>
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
import { getCurrency, getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { isHasPermission } from '@/helpers/auth.ts';
import { deleteOutletTable, getDetailOutlet, getOutletTables } from '@/modules/outlet/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/outlet/services/constants.ts';
import { UPDATE } from '@/modules/outlet/services/rbac.ts';
import CustomerQrModal from '@/modules/outlet/components/CustomerQrModal.vue';
import OutletQrCard from '@/modules/outlet/components/OutletQrCard.vue';
import TableFormModal from '@/modules/outlet/components/TableFormModal.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const route = useRoute();
const router = useRouter();
const outletID = computed(() => route.params.id as string);
const showQrModal = ref(false);
const secretCopied = ref(false);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));

// Fetch Detail
const loading = ref(true);
const outletDetail = ref<any>(null);
const tables = ref<any[]>([]);
const showTableDialog = ref(false);
const editingTable = ref<any>(null);

const activeTablesCount = computed(() => tables.value.filter((t) => t.is_active).length);
const cashSessionLabel = computed(() =>
  outletDetail.value?.cash_session_required === false ? 'Tanpa Buka Kasir' : 'Wajib Buka Kasir',
);
const cashOutLimitLabel = computed(() => {
  const limit = outletDetail.value?.cash_out_daily_limit;
  if (limit === null || limit === undefined || limit === '') return 'Tanpa batas';
  return getCurrency(Number(limit));
});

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

const copySecret = async () => {
  const secret = outletDetail.value?.guest_session_secret;
  if (!secret) return;
  try {
    await navigator.clipboard.writeText(secret);
    secretCopied.value = true;
    showToast({ type: 'success', title: 'Disalin', message: 'Kode rahasia disalin.' });
    setTimeout(() => {
      secretCopied.value = false;
    }, 1800);
  } catch {
    showToast({ type: 'error', title: 'Gagal menyalin', message: 'Salin kode secara manual.' });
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

const confirmRemoveTable = (table: any) => {
  showConfirm({
    header: `Hapus meja "${table.name}"?`,
    message: 'Meja ini akan dihapus dari outlet.',
    rejectLabel: 'Batal',
    acceptLabel: 'Hapus',
    type: 'warn',
    accept: () => removeTable(table.id),
  });
};

const removeTable = async (id: string) => {
  try {
    await deleteOutletTable(outletID.value, id);
    showToast({ type: 'success', title: 'Sukses', message: 'Meja berhasil dihapus.' });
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
