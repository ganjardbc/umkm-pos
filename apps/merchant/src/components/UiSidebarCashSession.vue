<template>
  <router-link
    :to="PRP_CASH_SESSION"
    class="ui-sidebar-cash"
    :class="[
      isCollapsed ? 'ui-sidebar-cash--collapsed' : 'ui-sidebar-cash--expanded',
      isOpen ? 'ui-sidebar-cash--open' : 'ui-sidebar-cash--closed',
    ]"
    :title="tooltipText"
    :aria-label="tooltipText"
    @click="emit('navigate')"
  >
    <template v-if="isCollapsed">
      <i class="pi pi-clock text-[16px]!" />
      <span
        class="absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-white dark:ring-[#18181b]"
        :class="isOpen ? 'bg-emerald-500' : 'bg-gray-400'"
      />
    </template>

    <template v-else>
      <span
        class="w-2 h-2 rounded-full shrink-0"
        :class="isOpen ? 'bg-emerald-500' : 'bg-gray-400'"
      />
      <div class="min-w-0 flex-1 text-left">
        <div class="text-xs font-semibold leading-4 truncate">
          {{ isOpen ? 'Kasir Buka' : 'Kasir Tutup' }}
        </div>
        <div class="text-[11px] leading-4 text-gray-500 dark:text-gray-400 truncate">
          {{ subtitle }}
        </div>
      </div>
      <i class="pi pi-chevron-right text-[10px]! text-gray-400 shrink-0" />
    </template>
  </router-link>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { PREFIX_ROUTE_PATH as PRP_CASH_SESSION } from '@/modules/cash-session/services/constants.ts';

defineProps<{
  isCollapsed?: boolean;
}>();

const emit = defineEmits<{ navigate: [] }>();

const { session, needsDrawer, isOpen } = useCashSession();

const startedLabel = computed(() => {
  if (!session.value) return '';
  const started = new Date(session.value.opened_at);
  if (Number.isNaN(started.getTime())) return '';
  const sameDay = started.toDateString() === new Date().toDateString();
  const timeText = started.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Sejak ${timeText}`;
  const dayText = started.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `${dayText}, ${timeText}`;
});

const subtitle = computed(() => {
  if (isOpen.value) return startedLabel.value || 'Sedang berlangsung';
  if (needsDrawer.value) return 'Pilih laci kasir';
  return 'Ketuk untuk buka kasir';
});

const tooltipText = computed(() =>
  isOpen.value ? `Kasir Buka · ${subtitle.value}` : `Kasir Tutup · ${subtitle.value}`,
);
</script>

<style scoped>
@import 'tailwindcss';
@import '@umkm-pos/ui/styles/themes.css';

.ui-sidebar-cash {
  @apply relative flex items-center rounded-lg border transition-colors cursor-pointer;
}

.ui-sidebar-cash--expanded {
  @apply w-full gap-2.5 px-3 py-2;
}

.ui-sidebar-cash--collapsed {
  @apply w-11 h-11 justify-center mx-auto;
}

.ui-sidebar-cash--open {
  @apply border-emerald-200/80 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:bg-emerald-950/50;
}

.ui-sidebar-cash--closed {
  @apply border-gray-200/80 bg-gray-100/70 text-gray-800 hover:bg-gray-100 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10;
}
</style>
