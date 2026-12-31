<template>
  <UiCard>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-base font-bold text-gray-900 dark:text-gray-50">Catatan Kas</h2>
      <SelectButton
        v-if="entries.length"
        v-model="filter"
        :options="filters"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
        aria-label="Saring catatan kas"
      />
    </div>

    <div v-if="!shown.length" class="py-8 text-center space-y-1">
      <i class="pi pi-receipt text-3xl! text-gray-300 dark:text-gray-600" aria-hidden="true" />
      <p class="text-sm font-semibold text-gray-900 dark:text-gray-50">
        {{ entries.length ? 'Tidak ada catatan jenis ini' : 'Belum ada catatan kas' }}
      </p>
      <p v-if="!entries.length" class="text-xs text-gray-500 dark:text-gray-400">
        Uang yang masuk atau keluar laci selain penjualan tampil di sini.
      </p>
    </div>

    <ul v-else class="divide-y divide-gray-100 dark:divide-gray-700">
      <li v-for="entry in shown" :key="entry.id" class="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
        <div
          class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
          :class="
            entry.type === 'in'
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
          "
        >
          <i
            class="pi text-sm!"
            :class="entry.type === 'in' ? 'pi-arrow-down-left' : 'pi-arrow-up-right'"
            aria-hidden="true"
          />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span class="text-sm font-semibold text-gray-900 dark:text-gray-50">
              {{ entry.category_name || categoryLabel(entry.category) }}
            </span>
            <Tag v-if="entry.is_reversal" value="Koreksi" severity="info" class="text-[10px]!" />
            <Tag v-else-if="entry.is_reversed" value="Dikoreksi" severity="secondary" class="text-[10px]!" />
          </div>
          <p v-if="entry.note" class="text-sm text-gray-600 dark:text-gray-300 break-words">{{ entry.note }}</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ formatDateTime(entry.created_at) }} · {{ entry.created_by_name || '-' }}
          </p>
        </div>

        <div
          class="shrink-0 text-sm font-bold tabular-nums"
          :class="
            entry.type === 'in'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-red-600 dark:text-red-400'
          "
        >
          <span class="sr-only">{{ entry.type === 'in' ? 'Masuk' : 'Keluar' }}</span>
          {{ entry.type === 'in' ? '+' : '−' }}{{ formatCash(entry.amount) }}
        </div>
      </li>
    </ul>
  </UiCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatCash } from '@/modules/cash-session/services/cash.ts';
import { categoryLabel } from '@/modules/cash-session/services/categories.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';

const props = defineProps<{ entries: any[] }>();

const filter = ref<'all' | 'in' | 'out'>('all');
const only = (type: string) => props.entries.filter((e) => type === 'all' || e.type === type);
// The API sends the oldest first.
const shown = computed(() => only(filter.value).reverse());
const filters = computed(() => [
  { label: `Semua (${props.entries.length})`, value: 'all' },
  { label: `Masuk (${only('in').length})`, value: 'in' },
  { label: `Keluar (${only('out').length})`, value: 'out' },
]);
</script>
