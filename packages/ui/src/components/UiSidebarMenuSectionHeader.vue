<template>
  <div>
    <div
      v-if="!isCollapsed"
      class="text-[10px] font-semibold tracking-wider text-gray-400 dark:text-gray-500 uppercase px-3 mb-1"
    >
      {{ label }}
    </div>
    <div
      v-if="isCollapsed && !isFirst"
      class="w-6 mx-auto border-b border-gray-200 dark:border-white/10 mb-2"
    />
  </div>
</template>

<script lang="ts" setup>
defineProps({
  label: {
    type: String,
    required: true,
  },
  isCollapsed: {
    type: Boolean,
    default: false,
  },
  isFirst: {
    type: Boolean,
    default: false,
  },
});
</script>
