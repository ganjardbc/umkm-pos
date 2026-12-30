<template>
  <component
    :is="item?.menus ? 'div' : 'router-link'"
    :to="item?.route"
    class="relative block"
  >
    <div
      class="group sidebar-menu-item sidebar-menu-item--dark"
      :class="{
        'sidebar-menu-item--active': isActive,
        'sidebar-menu-item--inactive': !isActive,
        'sidebar-menu-item--collapsed': isCollapsed,
      }"
      :title="isCollapsed ? item?.label : undefined"
      @click="item?.menus ? submenuCollapsed = !submenuCollapsed : emit('navigate')"
    >
      <i
        class="sidebar-menu-item__icon"
        :class="[
          item?.icon,
          isCollapsed ? 'sidebar-menu-item__icon--collapsed' : 'sidebar-menu-item__icon--expanded',
        ]"
      />
      <span
        v-if="!isCollapsed"
        class="sidebar-menu-item__label"
      >
        {{ item?.label }}
      </span>
      <i
        v-if="item?.menus && !isCollapsed"
        class="pi pi-chevron-right sidebar-menu-item__chevron"
        :class="{
          'sidebar-menu-item__chevron--open': submenuCollapsed,
        }"
      />
    </div>

    <div v-if="item?.menus && submenuCollapsed" class="mt-0.5">
      <slot />
    </div>
  </component>
</template>

<script lang="ts" setup>
interface MenuItem {
  label: string;
  route?: string;
  icon?: string;
  menus?: MenuItem[];
}

defineProps({
  item: {
    type: Object as () => MenuItem,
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

const submenuCollapsed = defineModel({
  type: Boolean,
  default: false,
});

const emit = defineEmits(['navigate']);
</script>

<style scoped>
@import "tailwindcss";
@import "../styles/themes.css";

.sidebar-menu-item {
  @apply flex items-center gap-2.5 rounded-lg px-3 py-2.5 cursor-pointer transition-colors duration-150;
}

.sidebar-menu-item--active {
  @apply bg-primary-50 text-primary font-semibold;
}

.sidebar-menu-item--active.sidebar-menu-item--dark {
  @apply dark:bg-primary-900 dark:text-primary-200;
}

.sidebar-menu-item--inactive {
  @apply bg-transparent text-gray-600 font-medium hover:bg-gray-100/80 hover:text-gray-900;
}

.sidebar-menu-item--inactive.sidebar-menu-item--dark {
  @apply dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-100;
}

.sidebar-menu-item--collapsed {
  @apply justify-center w-11 h-11 p-0! mx-auto;
}

.sidebar-menu-item__icon {
  @apply shrink-0 w-5 text-center;
}

.sidebar-menu-item__icon--collapsed {
  @apply text-[17px]!;
}

.sidebar-menu-item__icon--expanded {
  @apply text-[15px]!;
}

.sidebar-menu-item__label {
  @apply text-[13px] leading-5 overflow-hidden truncate flex-1;
}

.sidebar-menu-item__chevron {
  @apply text-[10px]! opacity-60 transition-transform duration-200;
}

.sidebar-menu-item__chevron--open {
  @apply rotate-90;
}
</style>
