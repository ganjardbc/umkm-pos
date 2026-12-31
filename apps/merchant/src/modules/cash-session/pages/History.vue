<template>
  <div class="w-full space-y-4">
    <!-- Title -->
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push(PREFIX_ROUTE_PATH)"
      />
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
        Riwayat Kasir
      </h1>
    </div>

    <!-- Filter Bar: Search + Period DatePicker + Difference Toggle -->
    <div class="flex flex-col lg:flex-row lg:items-center gap-2.5">
      <UiSearch
        v-model="form.search"
        type="search"
        placeholder="Cari nama pembuka kasir..."
        class="flex-1 min-w-0"
        @input="search"
      />

      <div class="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
        <DatePicker
          v-model="form.dateRange"
          selection-mode="range"
          :max-date="new Date()"
          date-format="dd M yy"
          placeholder="Pilih periode"
          show-icon
          icon-display="input"
          show-button-bar
          :manual-input="false"
          class="w-full sm:w-64 h-[42px] shrink-0"
          @update:model-value="applyFilter"
        />

        <SelectButton
          :model-value="form.onlyDifference"
          :options="differenceFilterOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-label="Filter selisih kas"
          class="history-session-toggle shrink-0 h-[42px] items-stretch"
          @update:model-value="onDifferenceFilterChange"
        />
      </div>
    </div>

    <p v-if="hasFilter" class="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500">
      <i class="pi pi-info-circle text-[11px]!" />
      <span>Filter periode &amp; selisih memeriksa 100 sesi terbaru.</span>
    </p>

    <UiLoading
      v-if="loading"
      message="Memuat riwayat..."
    />

    <UiEmptyState
      v-else-if="sessions.length === 0"
      icon="pi pi-history"
      :title="hasAnyFilter ? 'Riwayat tidak ditemukan' : 'Riwayat masih kosong'"
      :description="hasAnyFilter ? 'Ubah pencarian atau filter periode untuk melihat data lainnya.' : 'Sesi kasir yang dibuka dan ditutup akan tercatat di sini.'"
    />

    <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <UiCard
        v-for="item in sessions"
        :key="item.id"
        :interactive="isCanDetail && item.status !== 'open'"
        class="relative overflow-hidden gap-3.5!"
        @click="isCanDetail && item.status !== 'open' && onDetailSession(item)"
      >
        <!-- Header: Date, Time & Owner -->
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <div
              class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-sm"
              :class="
                item.status === 'open'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
              "
            >
              {{ getInitial(item.opened_by?.name) }}
            </div>
            <div class="min-w-0 space-y-0.5">
              <div class="text-sm font-extrabold text-gray-900 dark:text-gray-50 truncate">
                {{ formatDate(item.opened_at) }}
              </div>
              <div class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 min-w-0">
                <span class="shrink-0">{{ formatRangeTime(item.opened_at, item.closed_at) }}</span>
                <span class="text-gray-300 dark:text-white/20">·</span>
                <span class="truncate">{{ item.opened_by?.name || '-' }}</span>
                <template v-if="drawers.length > 1">
                  <span class="text-gray-300 dark:text-white/20">·</span>
                  <span class="truncate">{{ item.wallet?.name }}</span>
                </template>
              </div>
            </div>
          </div>

          <div class="flex flex-col items-end gap-1 shrink-0">
            <Tag
              :value="item.status === 'open' ? 'Buka' : 'Tutup'"
              :severity="item.status === 'open' ? 'success' : 'secondary'"
              class="text-[11px]!"
            />
            <span
              v-if="item.closed_by_system"
              class="text-[10px] font-semibold text-amber-600 dark:text-amber-400"
            >
              Otomatis
            </span>
          </div>
        </div>

        <!-- Primary Status Banner: Open or Cash Difference -->
        <div
          v-if="item.status === 'open'"
          class="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            Kasir sedang buka
          </span>
        </div>
        <div
          v-else-if="differenceSeverity(item.cash_difference)"
          class="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
          :class="diffBannerClass(item.cash_difference)"
        >
          <span class="text-xs font-semibold truncate">
            {{ differenceLabel(item.cash_difference) }}
          </span>
          <span class="text-sm font-extrabold tabular-nums shrink-0">
            {{ differenceDisplay(item.cash_difference) }}
          </span>
        </div>
        <div
          v-else
          class="rounded-xl border border-gray-200/80 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 bg-gray-50 text-gray-600 dark:bg-white/5 dark:text-gray-300"
        >
          <span class="text-xs font-medium">Tanpa catatan selisih kas</span>
        </div>

        <!-- Spacious 2-Column Cash Figures (never truncated) -->
        <div class="grid grid-cols-2 gap-3 pt-1">
          <div class="min-w-0">
            <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Awal</div>
            <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ formatCash(item.opening_cash) }}
            </div>
          </div>
          <div class="min-w-0 text-right">
            <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Akhir</div>
            <div class="mt-0.5 text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums truncate">
              {{ formatCash(item.closing_cash) }}
            </div>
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
import { onMounted, onUnmounted, ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage, formatDate, formatRangeTime } from '@umkm-pos/ui/helpers/utils';
import { PREFIX_ROUTE_NAME, PREFIX_ROUTE_PATH } from '@/modules/cash-session/services/constants.ts';
import { getListCashSession } from '@/modules/cash-session/services/api.ts';
import {
  formatCash,
  differenceDisplay,
  differenceLabel,
  differenceSeverity,
} from '@/modules/cash-session/helpers/summary.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { READ } from '@/modules/cash-session/services/rbac.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiSearch from '@umkm-pos/ui/components/UiSearch.vue';
import UiPagination from '@umkm-pos/ui/components/UiPagination.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const outlet = getOutlet();
const { drawers } = useCashSession();
const router = useRouter();

// RBAC
const isCanDetail = computed(() => isHasPermission(READ));

const getInitial = (name?: string) => (name?.trim().charAt(0).toUpperCase() || '?');

const diffBannerClass = (value: unknown) => {
  const severity = differenceSeverity(value as string | number | null | undefined);
  if (severity === 'success') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
  if (severity === 'warn') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
  }
  if (severity === 'danger') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300';
  }
  return 'bg-gray-100 text-gray-600 dark:bg-dark dark:text-gray-300';
};

// Fetch Data
const loading = ref(false);
const sessions = ref<any[]>([]);
const pagination = ref({
  page: 1,
  pageCount: 0,
  rows: 12,
  totalRecords: 0,
});

// Search & Filter state
const form = ref<{ search: string; dateRange: Date[] | null; onlyDifference: boolean }>({
  search: '',
  dateRange: null,
  onlyDifference: false,
});

// The list endpoint has no period or difference filter, so when one is active we load the
// latest 100 sessions and filter/paginate here. shortcut: older history is not reached while filtering.
const hasFilter = computed(() => Boolean(form.value.onlyDifference) || Boolean(form.value.dateRange?.[0]));
const hasAnyFilter = computed(() => hasFilter.value || Boolean(form.value.search.trim()));

const matchesFilter = (s: any) => {
  const [from, to] = form.value.dateRange || [];
  const start = new Date(s.opened_at).getTime();
  if (from && start < new Date(from).setHours(0, 0, 0, 0)) return false;
  if (to && start > new Date(to).setHours(23, 59, 59, 999)) return false;
  if (form.value.onlyDifference && !(Number(s.cash_difference) !== 0 && s.cash_difference != null)) return false;
  return true;
};

const fetchSessions = async () => {
  try {
    loading.value = true;
    const filtering = hasFilter.value;
    const payload = {
      outlet_id: outlet?.id,
      page: filtering ? 1 : pagination.value.page,
      limit: filtering ? 100 : pagination.value.rows,
      search: form.value.search ? form.value.search.trim() : undefined,
    };
    const response = await getListCashSession(payload);
    const { data, meta } = response?.data?.data || {};

    if (filtering) {
      const all = (data || []).filter(matchesFilter);
      const { page, rows } = pagination.value;
      sessions.value = all.slice((page - 1) * rows, page * rows);
      pagination.value.totalRecords = all.length;
      pagination.value.pageCount = Math.ceil(all.length / rows);
    } else {
      sessions.value = data || [];
      pagination.value.totalRecords = meta?.total;
      pagination.value.pageCount = meta?.totalPages;
    }
  } catch (error) {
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
  fetchSessions();
};

const differenceFilterOptions = [
  { label: 'Semua', value: false },
  { label: 'Ada Selisih', value: true },
];

const onDifferenceFilterChange = (val: boolean | null) => {
  if (val === null || val === undefined) return;
  form.value.onlyDifference = val;
  applyFilter();
};

const onPageChange = (event: any) => {
  pagination.value.page = event.page + 1;
  fetchSessions();
};

let searchDebounceTimer: ReturnType<typeof setTimeout>;
const search = () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    pagination.value.page = 1;
    fetchSessions();
  }, 300);
};

const onDetailSession = (session: any) => {
  router.push({
    name: `${PREFIX_ROUTE_NAME}-detail`,
    params: { id: session.id },
  });
};

onMounted(() => {
  fetchSessions();
});

onUnmounted(() => {
  clearTimeout(searchDebounceTimer);
});
</script>

<style scoped>
.history-session-toggle:deep(.p-togglebutton) {
  height: 100%;
  padding: 0.25rem;
}

.history-session-toggle:deep(.p-togglebutton-content) {
  height: 100%;
  padding: 0 0.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}
</style>
