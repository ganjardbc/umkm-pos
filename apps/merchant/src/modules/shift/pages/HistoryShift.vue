<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Riwayat Shift
      </h1>
    </div>

    <div class="flex flex-col md:flex-row md:items-center gap-4">
      <UiSearch
        v-model="form.search"
        type="search"
        placeholder="Cari riwayat..."
        class="w-full"
        @input="search"
      />
      <DatePicker
        v-model="form.dateRange"
        selection-mode="range"
        :max-date="new Date()"
        date-format="yy-mm-dd"
        placeholder="Periode"
        show-button-bar
        :manual-input="false"
        class="w-full md:w-64"
        @update:model-value="applyFilter"
      />
      <label class="flex items-center gap-2 text-sm whitespace-nowrap">
        <Checkbox v-model="form.onlyDifference" binary @update:model-value="applyFilter" />
        Hanya yang ada selisih
      </label>
    </div>
    <p v-if="hasFilter" class="text-xs text-slate-400">
      Filter memeriksa 100 catatan terbaru.
    </p>

    <UiLoading
      v-if="loading"
      message="Memuat riwayat..."
    />

    <UiEmptyState
      v-else-if="shifts.length === 0"
      icon="pi pi-history"
      title="Riwayat masih kosong"
      description="Shift yang telah dibuka dan ditutup akan tercatat di sini."
    />

    <div v-else class="grid gap-3 md:grid-cols-2">
      <UiCard
        v-for="item in shifts"
        :key="item.id"
        class="transition-shadow"
        :class="isCanDetail && item.status !== 'open' ? 'cursor-pointer hover:shadow-md' : ''"
        @click="isCanDetail && item.status !== 'open' && onDetailShift(item)"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-0.5">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                {{ formatDate(item.start_time) }}
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400">
                {{ formatRangeTime(item.start_time, item.end_time) }}
              </div>
              <div class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 pt-0.5">
                <i class="pi pi-user text-[11px]!" />
                <span class="truncate">{{ item.shift_owner?.name || '-' }}</span>
              </div>
            </div>

            <div class="flex flex-col items-end gap-1 shrink-0">
              <Tag
                :value="item.status === 'open' ? 'Buka' : 'Tutup'"
                :severity="item.status === 'open' ? 'success' : 'secondary'"
              />
              <span
                v-if="item.closed_by_system"
                class="text-[11px] text-amber-600 dark:text-amber-400 font-medium"
              >
                Ditutup otomatis
              </span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 rounded-xl bg-gray-50 dark:bg-dark p-3">
            <div class="min-w-0">
              <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Awal</div>
              <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
                {{ formatCash(item.opening_cash) }}
              </div>
            </div>
            <div class="min-w-0">
              <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Akhir</div>
              <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
                {{ formatCash(item.closing_cash) }}
              </div>
            </div>
            <div class="min-w-0">
              <div class="text-[11px] text-gray-500 dark:text-gray-400">Selisih</div>
              <div class="mt-0.5">
                <Tag
                  v-if="differenceSeverity(item.cash_difference)"
                  :value="formatCash(item.cash_difference)"
                  :severity="differenceSeverity(item.cash_difference) ?? undefined"
                  class="text-[10px]!"
                />
                <span v-else class="text-xs font-semibold text-gray-500 dark:text-gray-400">-</span>
              </div>
            </div>
          </div>

          <div
            v-if="isCanDetail && item.status !== 'open'"
            class="flex items-center justify-end text-xs font-semibold text-primary dark:text-primary-400"
          >
            <span>Lihat Detail</span>
            <i class="pi pi-chevron-right text-[10px]! ml-1" />
          </div>
        </div>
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
import { getErrorMessage, formatDate, formatRangeTime } from '@umkm-pos/ui/helpers/utils';
import { PREFIX_ROUTE_NAME } from '@/modules/shift/services/constants.ts';
import { getListShift } from '@/modules/shift/services/api.ts';
import { formatCash, differenceSeverity } from '@/modules/shift/services/cash.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { READ } from '@/modules/shift/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const outlet = getOutlet();
const router = useRouter();

// RBAC
const isCanDetail = computed(() => isHasPermission(READ));

// Fetch Data
const loading = ref(false);
const shifts = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 10,
  totalRecords: 0,
});

// The list endpoint has no period or difference filter, so when one is active we load the
// latest 100 shifts and filter/paginate here. shortcut: older history is not reached while filtering.
const hasFilter = computed(() => !!form.value.onlyDifference || !!form.value.dateRange?.[0]);

const matchesFilter = (s: any) => {
  const [from, to] = form.value.dateRange || [];
  const start = new Date(s.start_time).getTime();
  if (from && start < new Date(from).setHours(0, 0, 0, 0)) return false;
  if (to && start > new Date(to).setHours(23, 59, 59, 999)) return false;
  if (form.value.onlyDifference && !(Number(s.cash_difference) !== 0 && s.cash_difference != null)) return false;
  return true;
};

const fetchShift = async () => {
  try {
    loading.value = true;
    const filtering = hasFilter.value;
    const payload = {
      outlet_id: outlet?.id,
      page: filtering ? 1 : pagination.value.page,
      limit: filtering ? 100 : pagination.value.rows,
      search: form.value.search ? form.value.search.trim() : undefined,
    };
    const response = await getListShift(payload);
    const { data, meta } = response?.data?.data || {};

    if (filtering) {
      const all = (data || []).filter(matchesFilter);
      const { page, rows } = pagination.value;
      shifts.value = all.slice((page - 1) * rows, page * rows);
      pagination.value.totalRecords = all.length;
      pagination.value.pageCount = Math.ceil(all.length / rows);
    } else {
      shifts.value = data || [];
      pagination.value.totalRecords = meta?.total;
      pagination.value.pageCount = meta?.totalPages;
    }
  } catch (error) {
    console.log(error);
    showToast({
        type: 'error',
        title: 'Gagal',
        message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat riwayat.',
    });
  } finally {
    loading.value = false;
  }
};

const applyFilter = () => {
  pagination.value.page = 1;
  fetchShift();
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchShift();
};

// Search
const form = ref<{ search: string; dateRange: Date[] | null; onlyDifference: boolean }>({
  search: '',
  dateRange: null,
  onlyDifference: false,
});

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchShift();
  }, 300);
};

const onDetailShift = (shift: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: { id: shift.id },
  });
}

onMounted(() => {
  fetchShift();
});
</script>

<style scoped>
</style>
