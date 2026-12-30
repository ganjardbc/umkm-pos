<template>
  <div
    :class="{
      'ml-5 pl-2 border-l border-gray-200 dark:border-white/10 flex flex-col gap-0.5': !isCollapsed,
    }"
  >
    <router-link
      :key="item?.label"
      :to="item?.route || '#'"
      @click="emit('navigate')"
    >
      <div
        class="flex items-center px-2.5 py-1.5 rounded-md cursor-pointer transition-colors"
        :class="{
          'text-gray-500 hover:text-gray-900 hover:bg-gray-100/70 dark:text-gray-400 dark:hover:text-gray-100 dark:hover:bg-white/5': !isActive,
          'text-primary bg-primary-50/70 dark:text-primary-200 dark:bg-primary-900/60 font-semibold': isActive,
          'justify-center py-2!': isCollapsed,
        }"
        :title="isCollapsed ? item?.label : undefined"
      >
        <i
          v-if="isCollapsed"
          class="min-w-6 pi pi-circle-fill text-[8px]! text-center"
        />
        <span
          v-if="!isCollapsed"
          class="text-xs overflow-hidden truncate flex-1"
        >
          {{ item?.label }}
        </span>
      </div>
    </router-link>
  </div>
</template>

<script lang="ts" setup>
interface SubmenuItem {
  label: string;
  route?: string;
  icon?: string;
  menus?: SubmenuItem[];
}

defineProps({
  item: {
    type: Object as () => SubmenuItem,
    required: true,
  },
  isCollapsed: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['navigate']);
</script>
