<template>
  <ul class="divide-y divide-gray-100 dark:divide-gray-700">
    <li v-for="entry in entries" :key="entry.id">
      <label class="flex items-start gap-3 py-2.5 cursor-pointer">
        <Checkbox v-model="selected" :value="entry.id" :disabled="disabled" />
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">{{ entry.wallet_name }}</span>
          <span class="block text-xs text-gray-500 dark:text-gray-400 break-words">
            {{ formatDateTime(entry.occurred_at) }}<template v-if="entry.note"> · {{ entry.note }}</template>
          </span>
        </span>
        <span class="shrink-0 text-sm font-bold tabular-nums text-gray-900 dark:text-gray-50">
          {{ formatCash(entry.amount) }}
        </span>
      </label>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import type { Spending } from '@/modules/purchase/services/api.ts';

defineProps<{ entries: Spending[]; disabled?: boolean }>();
const selected = defineModel<string[]>({ required: true });
</script>
