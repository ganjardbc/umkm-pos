<template>
  <div class="space-y-2">
    <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
      Shift Terakhir
    </div>

    <UiCard
      class="cursor-pointer transition-shadow hover:shadow-md!"
      @click="openDetail"
    >
      <div class="space-y-4">
        <!-- Identity + Difference Tag -->
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 shrink-0 rounded-full bg-primary-50 dark:bg-dark flex items-center justify-center text-primary dark:text-primary-400 font-bold">
            {{ ownerInitial }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
              {{ ownerName }}
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
              {{ shift.closed_by_system ? 'Ditutup otomatis' : 'Ditutup' }} {{ closedTime }}
            </div>
          </div>
          <Tag
            v-if="diffSeverity"
            :value="diffTagValue"
            :severity="diffSeverity"
            class="text-xs! shrink-0"
          />
        </div>

        <!-- 2-Column Summary Tiles -->
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl bg-primary-50/70 dark:bg-dark p-3 space-y-0.5">
            <div class="text-xs text-gray-500 dark:text-gray-400">Kas Akhir</div>
            <div class="text-lg font-extrabold text-gray-900 dark:text-gray-50 truncate">
              {{ rows['Kas Akhir'] }}
            </div>
          </div>
          <div class="rounded-xl bg-gray-50 dark:bg-dark p-3 space-y-0.5">
            <div class="text-xs text-gray-500 dark:text-gray-400">Transaksi</div>
            <div class="text-lg font-extrabold text-gray-900 dark:text-gray-50">
              {{ shift.total_transactions ?? 0 }}
            </div>
          </div>
        </div>

        <!-- Participants -->
        <div v-if="participantNames.length" class="flex flex-wrap gap-1.5">
          <span
            v-for="(name, i) in participantNames"
            :key="`${name}-${i}`"
            class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 dark:border-gray-700 px-2.5 py-1 text-xs text-gray-700 dark:text-gray-300"
          >
            <i class="pi pi-user text-[10px]! text-gray-400" />
            {{ name }}
          </span>
        </div>

        <!-- Cash Breakdown -->
        <div class="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-2 text-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Awal</span>
            <span class="font-semibold text-gray-900 dark:text-gray-50">{{ rows['Kas Awal'] }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Penjualan Tunai</span>
            <span class="font-semibold text-gray-900 dark:text-gray-50">{{ rows['Penjualan Tunai'] }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Masuk</span>
            <span
              class="font-semibold"
              :class="totalIn > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-gray-50'"
            >
              {{ totalIn > 0 ? `+${rows['Kas Masuk']}` : rows['Kas Masuk'] }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Keluar</span>
            <span
              class="font-semibold"
              :class="totalOut > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50'"
            >
              {{ totalOut > 0 ? `−${rows['Kas Keluar']}` : rows['Kas Keluar'] }}
            </span>
          </div>

          <div class="border-b border-dashed border-gray-300 dark:border-gray-600 my-1" />

          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-gray-900 dark:text-gray-50">Kas Seharusnya</span>
            <span class="font-bold text-gray-900 dark:text-gray-50">{{ rows['Kas Seharusnya'] }}</span>
          </div>
        </div>

        <div class="flex items-center justify-center gap-1.5 pt-1 text-xs font-bold text-primary dark:text-primary-400">
          <span>Lihat detail shift</span>
          <i class="pi pi-chevron-right text-[10px]!" />
        </div>
      </div>
    </UiCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { PREFIX_ROUTE_NAME } from '@/modules/shift/services/constants.ts';
import {
  closeSummary,
  differenceDisplay,
  differenceSeverity,
  type ClosedShiftSummary,
} from '@/modules/shift/helpers/summary.ts';

export interface LastShiftData extends ClosedShiftSummary {
  id: string;
  end_time?: string | null;
  closed_by_system?: boolean;
  shift_owner?: { name?: string } | null;
  participants?: { user_name?: string; user?: { name?: string } }[];
  total_transactions?: number;
}

const props = defineProps<{
  shift: LastShiftData;
}>();

const router = useRouter();

const rows = computed(() => Object.fromEntries(closeSummary(props.shift)));
const ownerName = computed(() => props.shift.shift_owner?.name || '-');
const ownerInitial = computed(() => ownerName.value.trim().charAt(0).toUpperCase() || '?');
const closedTime = computed(() => (props.shift.end_time ? formatDateTime(props.shift.end_time) : '-'));
const totalIn = computed(() => Number(props.shift.total_cash_in ?? 0));
const totalOut = computed(() => Number(props.shift.total_cash_out ?? 0));
const diffSeverity = computed(() => differenceSeverity(props.shift.cash_difference));
const diffTagValue = computed(() => {
  const diff = Number(props.shift.cash_difference ?? 0);
  return diff === 0 ? 'Kas pas' : differenceDisplay(diff);
});

const participantNames = computed(() =>
  (props.shift.participants || [])
    .map((p) => p.user_name || p.user?.name || '')
    .filter(Boolean),
);

const openDetail = () => {
  router.push({ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id: props.shift.id } });
};
</script>
