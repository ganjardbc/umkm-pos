<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Laporan Harian Kasir
      </h1>

      <DatePicker
        v-model="date"
        :max-date="new Date()"
        date-format="yy-mm-dd"
        show-button-bar
        :manual-input="false"
        placeholder="Pilih tanggal"
        show-icon
        class="w-full sm:w-56 shrink-0"
        @update:model-value="fetchReport"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat laporan..." />

    <UiEmptyState
      v-else-if="report && report.sessions.length === 0"
      icon="pi pi-clock"
      title="Tidak ada sesi kasir pada tanggal ini"
      description="Pilih tanggal lain untuk melihat ringkasan sesi kasir."
    />

    <template v-else-if="report">
      <Message v-if="report.open_sessions" severity="info" icon="pi pi-lock">
        {{ report.open_sessions }} kasir masih buka. Kas seharusnya dan penjualan tunainya baru muncul setelah ditutup, dan belum masuk total.
      </Message>

      <ReportTotals :items="totalCards" />

      <div class="space-y-3">
        <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Per Kasir Dibuka ({{ report.sessions.length }})
        </h2>

        <div class="grid gap-3 md:grid-cols-2">
          <UiCard
            v-for="session in report.sessions"
            :key="session.id || session.opened_at"
          >
            <div class="space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 space-y-0.5">
                  <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ session.opened_by?.name || 'Kasir' }}
                  </div>
                  <div class="text-xs text-gray-500 dark:text-gray-400">
                    {{ formatRangeTime(session.opened_at, session.closed_at) }}
                  </div>
                </div>

                <Tag
                  :value="session.status === 'open' ? 'Buka' : session.closed_by_system ? 'Ditutup otomatis' : 'Tutup'"
                  :severity="session.status === 'open' ? 'success' : 'secondary'"
                  class="shrink-0"
                />
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-xl bg-gray-50 dark:bg-dark p-3">
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Awal</div>
                  <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ formatCash(session.opening_cash) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Penjualan Tunai</div>
                  <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ formatCash(session.cash_sales) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Masuk</div>
                  <div class="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate">
                    {{ formatCash(session.cash_in) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Keluar</div>
                  <div class="text-xs font-bold text-red-600 dark:text-red-400 truncate">
                    {{ formatCash(session.cash_out) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Kas Akhir</div>
                  <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
                    {{ session.closed_by_system ? 'Tidak dihitung' : formatCash(session.closing_cash) }}
                  </div>
                </div>
                <div class="min-w-0">
                  <div class="text-[11px] text-gray-500 dark:text-gray-400">Selisih</div>
                  <div class="mt-0.5">
                    <Tag
                      v-if="differenceSeverity(session.cash_difference)"
                      :value="formatCash(session.cash_difference)"
                      :severity="differenceSeverity(session.cash_difference) ?? undefined"
                      class="text-[10px]!"
                    />
                    <span v-else class="text-xs font-semibold text-gray-500 dark:text-gray-400">-</span>
                  </div>
                </div>
              </div>
            </div>
          </UiCard>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import dayjs from 'dayjs';
import { getOutlet } from '@/helpers/auth.ts';
import { getDailyReport } from '@/modules/cash-session/services/api.ts';
import { formatCash, differenceSeverity } from '@/modules/cash-session/services/cash.ts';
import { getErrorMessage, formatRangeTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import ReportTotals from '@/modules/reports/components/ReportTotals.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

const outlet = getOutlet();
const date = ref<Date | null>(new Date());
const loading = ref(false);
const report = ref<any>(null);

const totalCards = computed(() => {
  const t = report.value?.totals || {};
  return [
    { label: 'Kas Awal', value: formatCash(t.opening_cash) },
    { label: 'Penjualan Tunai', value: formatCash(t.cash_sales) },
    { label: 'Kas Masuk', value: formatCash(t.cash_in) },
    { label: 'Kas Keluar', value: formatCash(t.cash_out) },
    { label: 'Kas Seharusnya', value: formatCash(t.expected_cash) },
    { label: 'Kas Akhir', value: formatCash(t.closing_cash) },
    { label: 'Selisih', value: formatCash(t.cash_difference) },
    { label: 'Transaksi', value: String(t.transactions ?? 0) },
  ];
});

const fetchReport = async () => {
  if (!date.value) return; // cleared via the picker's button bar
  try {
    loading.value = true;
    const response = await getDailyReport(outlet.id, dayjs(date.value).format('YYYY-MM-DD'));
    report.value = response?.data?.data || null;
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Terjadi kesalahan saat memuat laporan.',
    });
  } finally {
    loading.value = false;
  }
};

onMounted(fetchReport);
</script>
