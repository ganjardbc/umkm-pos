<template>
  <div class="grid grid-cols-2 xl:grid-cols-4 gap-3">
    <div
      v-for="item in items"
      :key="item.label"
      class="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dark-secondary p-4 flex items-start gap-3"
    >
      <div
        v-if="item.icon"
        class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
        :class="item.badgeClass || 'bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200'"
      >
        <i :class="['pi', item.icon, 'text-sm!']" />
      </div>
      <div class="min-w-0 flex-1 space-y-0.5">
        <div class="text-xs font-medium text-gray-500 dark:text-gray-400 truncate">
          {{ item.label }}
        </div>
        <div class="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
          {{ item.value }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
export interface ReportTotalItem {
  label: string;
  value: string;
  icon?: string;
  badgeClass?: string;
}

defineProps<{ items: ReportTotalItem[] }>();
</script>
