<template>
  <UiCard>
    <div class="space-y-3">
      <div class="w-full flex gap-4 items-center justify-between">
        <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Catatan Kas ({{ entries.length }})
        </h2>
        <slot name="action" />
      </div>

      <div v-if="!entries.length" class="py-4 text-sm text-gray-500 dark:text-gray-400">
        Belum ada catatan kas.
      </div>

      <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
        <div
          v-for="(entry, index) in entries"
          :key="entry.id || index"
          class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
        >
          <div class="flex items-center gap-3 min-w-0">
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
              />
            </div>

            <div class="min-w-0">
              <div class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                {{ entry.category_name || categoryLabel(entry.category) }}{{ entry.note ? ` · ${entry.note}` : '' }}
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                <span v-if="entry.is_reversed" class="font-semibold">Dikoreksi · </span>
                {{ entry.created_by_name || '-' }} · {{ formatDateTime(entry.created_at) }}
              </div>
            </div>
          </div>

          <div class="text-right shrink-0 space-y-0.5">
            <div
              class="text-sm font-bold"
              :class="
                entry.type === 'in'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              "
            >
              {{ entry.type === 'in' ? '+' : '−' }}{{ formatCash(entry.amount) }}
            </div>
            <Tag
              :value="entry.type === 'in' ? 'MASUK' : 'KELUAR'"
              :severity="entry.type === 'in' ? 'success' : 'danger'"
              class="text-[10px]!"
            />
          </div>
        </div>
      </div>
    </div>
  </UiCard>
</template>

<script setup lang="ts">
import { formatCash } from '@/modules/cash-session/services/cash.ts';
import { categoryLabel } from '@/modules/cash-session/services/categories.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';

defineProps<{ entries: any[] }>();
</script>
