<template>
  <UiCard v-if="due.length">
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Utang jatuh tempo</h2>
        <RouterLink
          :to="{ name: PREFIX_ROUTE_NAME, query: { status: 'open' } }"
          class="shrink-0 text-xs font-semibold text-primary dark:text-primary-400 hover:underline"
        >
          Lihat semua
        </RouterLink>
      </div>

      <ul class="divide-y divide-gray-100 dark:divide-gray-700">
        <li
          v-for="item in due.slice(0, SHOWN)"
          :key="item.supplier_id ?? ''"
          class="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
        >
          <div class="min-w-0">
            <div class="truncate text-sm font-semibold text-gray-900 dark:text-gray-50">
              {{ item.name || 'Tanpa supplier' }}
            </div>
            <div
              class="text-xs"
              :class="item.overdue ? 'font-medium text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'"
            >
              {{ item.overdue ? `${formatCash(item.overdue)} lewat sejak` : 'Jatuh tempo' }}
              {{ formatDate(item.next_due_on!) }}
            </div>
          </div>
          <span class="shrink-0 text-sm font-bold tabular-nums text-gray-900 dark:text-gray-50">
            {{ formatCash(item.overdue + item.due_soon) }}
          </span>
        </li>
      </ul>

      <p v-if="due.length > SHOWN" class="text-xs text-gray-500 dark:text-gray-400">
        Dan {{ due.length - SHOWN }} supplier lain.
      </p>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { formatDate } from '@umkm-pos/ui/helpers/utils';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getPayables, type Payables } from '@/modules/purchase/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/purchase/services/constants.ts';

const props = defineProps<{ outletId: string }>();

const SHOWN = 3;
const suppliers = ref<Payables['suppliers']>([]);
// Sorted by the nearest due date already.
const due = computed(() => suppliers.value.filter((item) => item.overdue + item.due_soon > 0));

onMounted(async () => {
  // Stays hidden on failure, like the other dashboard snapshots.
  suppliers.value = await getPayables(props.outletId)
    .then((result) => result.suppliers)
    .catch(() => []);
});
</script>
