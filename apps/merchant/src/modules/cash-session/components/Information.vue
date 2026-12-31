<template>
  <UiCard>
    <div class="space-y-4">
      <!-- Hero Identity -->
      <div class="flex items-start gap-4">
        <div
          class="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center font-extrabold text-xl"
          :class="
            currentSession.status === 'open'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'
          "
        >
          {{ ownerInitial }}
        </div>

        <div class="min-w-0 flex-1 space-y-1">
          <div class="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Dibuka Oleh
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
            {{ currentSession.opened_by?.name || '-' }}
          </h2>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <span class="inline-flex items-center gap-1">
              <i class="pi pi-shop text-[11px]!" />
              <span>{{ currentSession.outlet?.name || '-' }}</span>
            </span>
            <span v-if="currentSession.wallet" class="inline-flex items-center gap-1">
              <i class="pi pi-wallet text-[11px]!" />
              <span>{{ currentSession.wallet.name }}</span>
            </span>
            <span class="inline-flex items-center gap-1">
              <i class="pi pi-calendar text-[11px]!" />
              <span>{{ currentSession.opened_at ? formatDate(currentSession.opened_at) : '-' }}</span>
            </span>
            <span v-if="currentSession.closed_at" class="inline-flex items-center gap-1">
              <i class="pi pi-clock text-[11px]!" />
              <span>Ditutup {{ formatDateTime(currentSession.closed_at) }}</span>
            </span>
          </div>
        </div>
      </div>

      <Message v-if="currentSession.closed_by_system" severity="warn" icon="pi pi-info-circle">
        Ditutup otomatis oleh sistem. Kas akhir tidak dihitung, jadi selisih tidak tersedia.
      </Message>

      <!-- 3-Column Operational KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-gray-100 dark:border-white/10">
        <div class="flex items-center gap-3 rounded-xl bg-gray-50 dark:bg-dark px-3.5 py-3">
          <div class="w-9 h-9 shrink-0 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
            <i class="pi pi-user text-sm!" />
          </div>
          <div class="min-w-0">
            <div class="text-[11px] text-gray-500 dark:text-gray-400">Ditutup Oleh</div>
            <div class="text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums">
              {{ currentSession.closed_by?.name || (currentSession.closed_by_system ? 'Sistem' : '-') }}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-xl bg-gray-50 dark:bg-dark px-3.5 py-3">
          <div class="w-9 h-9 shrink-0 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center">
            <i class="pi pi-shopping-cart text-sm!" />
          </div>
          <div class="min-w-0">
            <div class="text-[11px] text-gray-500 dark:text-gray-400">Total Transaksi</div>
            <div class="text-sm font-bold text-gray-900 dark:text-gray-50 tabular-nums">
              {{ currentSession.total_transactions || 0 }} trx
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-xl bg-gray-50 dark:bg-dark px-3.5 py-3">
          <div class="w-9 h-9 shrink-0 rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center">
            <i class="pi pi-clock text-sm!" />
          </div>
          <div class="min-w-0">
            <div class="text-[11px] text-gray-500 dark:text-gray-400">Jam Operasional</div>
            <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">
              {{ formatRangeTime(currentSession.opened_at, currentSession.closed_at) }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatDate, formatDateTime, formatRangeTime } from '@umkm-pos/ui/helpers/utils';

const props = defineProps<{
  currentSession: any;
}>();

const ownerInitial = computed(() =>
  props.currentSession?.opened_by?.name?.trim().charAt(0).toUpperCase() || '?',
);
</script>
