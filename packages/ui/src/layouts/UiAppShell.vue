<template>
  <div class="default-layout default-layout--dark">
    <!-- Mobile Backdrop -->
    <div
      v-if="isMobile && isCollapsed"
      class="fixed inset-0 z-[38] bg-black/40 backdrop-blur-[1px] transition-opacity"
      aria-hidden="true"
      @click="handleOpenSidebar"
    />

    <!-- Sidebar -->
    <aside
      class="default-layout__sidebar default-layout__sidebar--dark"
      :class="{
        'default-layout__sidebar--small': isSmallSidebar,
        'default-layout__sidebar--full': !isSmallSidebar && !isMobile,
        'default-layout__sidebar--mobile': isMobile,
        'default-layout__sidebar--mobile-open': isMobile && isCollapsed,
        'default-layout__sidebar--mobile-closed': isMobile && !isCollapsed,
      }"
    >
      <div
        class="default-layout__sidebar-header"
        :class="{
          'default-layout__sidebar-header--mobile': isMobile,
          'default-layout__sidebar-header--desktop': !isMobile && !isSmallSidebar,
          'default-layout__sidebar-header--small': isSmallSidebar,
          'default-layout__sidebar-header--bordered': sidebarHeaderBorder,
        }"
      >
        <router-link
          :to="homePath"
          class="default-layout__logo"
          @click="closeOnMobile"
        >
          <Image
            :src="isSmallSidebar ? icon : logo"
            alt="Logo"
            :class="{
              'max-w-8': isSmallSidebar,
              'max-w-24': !isSmallSidebar,
            }"
          />
        </router-link>

        <Button
          v-if="isMobile"
          severity="secondary"
          variant="text"
          size="small"
          icon="pi pi-times"
          rounded
          aria-label="Tutup menu"
          class="default-layout__sidebar-close"
          @click="handleOpenSidebar"
        />
      </div>

      <!-- Content -->
      <nav class="default-layout__sidebar-content" aria-label="Navigasi utama">
        <slot name="sidebar-menu" :is-collapsed="isSmallSidebar" :navigate="closeOnMobile" />
      </nav>

      <!-- Footer -->
      <div
        v-if="$slots['sidebar-footer']"
        class="default-layout__sidebar-footer"
        :class="{
          'default-layout__sidebar-footer--small': isSmallSidebar,
          'default-layout__sidebar-footer--full': !isSmallSidebar,
        }"
      >
        <slot name="sidebar-footer" :is-collapsed="isSmallSidebar" :navigate="closeOnMobile" />
      </div>

      <!-- Floating Collapse Button (Desktop / Tablet) -->
      <button
        v-if="!isMobile"
        type="button"
        class="default-layout__sidebar-collapse"
        :aria-label="isSmallSidebar ? 'Perluas sidebar' : 'Ciutkan sidebar'"
        :title="isSmallSidebar ? 'Perluas sidebar' : 'Ciutkan sidebar'"
        @click="handleOpenSidebar"
      >
        <i
          class="pi text-[11px]!"
          :class="isSmallSidebar ? 'pi-angle-double-right' : 'pi-angle-double-left'"
        />
      </button>
    </aside>

    <!-- Body -->
    <div class="default-layout__body default-layout__body--dark">
      <!-- Header -->
      <header class="default-layout__header default-layout__header--dark">
        <div class="default-layout__header-content">
          <div class="default-layout__header-left">
            <Button
              v-if="isMobile"
              severity="secondary"
              variant="text"
              size="small"
              icon="pi pi-bars"
              rounded
              aria-label="Buka menu"
              class="default-layout__header-toggle"
              @click="handleOpenSidebar"
            />

            <Button
              v-if="isBack"
              severity="secondary"
              variant="text"
              size="small"
              icon="pi pi-arrow-left"
              rounded
              aria-label="Kembali"
              class="default-layout__header-back"
              @click="router.back()"
            />

            <Breadcrumb
              v-if="breadcrumbs.length && isWeb"
              :home="home"
              :model="breadcrumbs"
              class="bg-transparent! p-0! text-xs!"
            >
              <template #item="{ item, props: itemProps }">
                <router-link v-if="item.route" v-slot="{ href, navigate }" :to="item.route" custom>
                  <a :href="href" v-bind="itemProps.action" class="inline-flex items-center gap-1.5" @click="navigate">
                    <span v-if="item.icon" :class="[item.icon, 'text-xs! text-gray-400 dark:text-gray-500']" />
                    <span
                      class="default-layout__breadcrumb-label default-layout__breadcrumb-label--dark"
                      :class="{
                        'text-gray-900! dark:text-gray-100! font-semibold!': item.isActive,
                      }"
                    >{{ item.label }}</span>
                  </a>
                </router-link>
                <a v-else :href="item.url" :target="item.target" v-bind="itemProps.action">
                  <span class="default-layout__breadcrumb-label default-layout__breadcrumb-label--dark">{{ item.label }}</span>
                </a>
              </template>
            </Breadcrumb>

            <span
              v-else
              class="default-layout__header-title default-layout__header-title--dark"
            >
              {{ title }}
            </span>
          </div>

          <div class="default-layout__header-right">
            <slot name="header-right" :is-collapsed="isSmallSidebar" :navigate="closeOnMobile" />
          </div>
        </div>
      </header>

      <!-- Content -->
      <main class="default-layout__content">
        <div class="default-layout__content-container">
          <slot />
        </div>
      </main>

      <!-- Footer -->
      <div
        id="layout-footer"
        class="default-layout__footer default-layout__footer--dark"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

const props = withDefaults(
  defineProps<{
    /** Where the sidebar logo and the breadcrumb home icon point. */
    homePath: string;
    /** Full-width logo, shown when the sidebar is expanded. */
    logo: string;
    /** Square mark, shown when the sidebar is collapsed. */
    icon: string;
    title?: string;
    isBack?: boolean;
    breadcrumbs?: any[];
    /** Driven by the app's auth store: 'web' | 'tablet' | 'mobile'. */
    deviceType?: string;
    /** Rule under the sidebar logo. apps/merchant renders without it. */
    sidebarHeaderBorder?: boolean;
  }>(),
  {
    title: '-',
    isBack: false,
    breadcrumbs: () => [],
    deviceType: 'web',
    sidebarHeaderBorder: true,
  },
);

const router = useRouter();

const home = computed(() => ({
  icon: 'pi pi-home',
  route: props.homePath,
}));

const isMobile = computed(() => props.deviceType === 'mobile');
const isWeb = computed(() => props.deviceType === 'web');

// Sidebar collapsed (on mobile, true means drawer is open)
const isCollapsed = ref(false);

const isSmallSidebar = computed(() => {
  if (isMobile.value) {
    return false;
  }
  return isCollapsed.value;
});

const handleOpenSidebar = () => {
  isCollapsed.value = !isCollapsed.value;
};

/** Slot content calls this on navigation so the mobile drawer closes itself. */
const closeOnMobile = () => {
  if (isMobile.value) {
    isCollapsed.value = false;
  }
};

watch(
  () => props.deviceType,
  () => {
    if (isWeb.value) {
      isCollapsed.value = false;
    } else if (isMobile.value) {
      isCollapsed.value = false;
    } else {
      isCollapsed.value = true;
    }
  },
  { immediate: true },
);

defineExpose({ isCollapsed, isSmallSidebar, handleOpenSidebar });
</script>
<style scoped>
@import "tailwindcss";
@import '../styles/themes.css';

/* Main Layout */
.default-layout {
  @apply relative w-full h-dvh flex bg-white;
}

.default-layout--dark {
  @apply dark:bg-dark-secondary;
}

/* Sidebar */
.default-layout__sidebar {
  @apply top-0 h-dvh shrink-0 z-[35] border-r border-gray-200/80 flex flex-col transition-all duration-200 ease-out bg-white;
}

.default-layout__sidebar--dark {
  @apply dark:bg-dark-secondary dark:border-white/10;
}

.default-layout__sidebar--small {
  @apply w-[68px] relative;
}

.default-layout__sidebar--full {
  @apply w-60 relative;
}

.default-layout__sidebar-collapse {
  @apply absolute -right-3 top-4 z-10 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer bg-white text-gray-500 border border-gray-200 shadow-xs transition-colors hover:bg-primary hover:text-white hover:border-primary dark:bg-dark-secondary dark:text-gray-400 dark:border-white/15 dark:hover:bg-primary dark:hover:text-white dark:hover:border-primary;
}

.default-layout__sidebar--mobile {
  @apply w-[280px] max-w-[85vw] fixed z-40 shadow-2xl;
}

.default-layout__sidebar--mobile-open {
  @apply left-0;
}

.default-layout__sidebar--mobile-closed {
  @apply -left-full shadow-none;
}

.default-layout__sidebar-header {
  @apply w-full h-14 shrink-0 flex items-center px-3;
}

.default-layout__sidebar-header--bordered {
  @apply border-b border-gray-200/80 dark:border-white/10;
}

.default-layout__sidebar-header--mobile {
  @apply justify-between px-4;
}

.default-layout__sidebar-header--desktop {
  @apply justify-start px-4;
}

.default-layout__sidebar-header--small {
  @apply justify-center px-2;
}

.default-layout__logo {
  @apply flex items-center transition-opacity hover:opacity-85;
}

.default-layout__sidebar-close {
  @apply w-8! h-8!;
}

.default-layout__sidebar-content {
  @apply px-2.5 py-3 flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto;
}

.default-layout__sidebar-footer {
  @apply flex justify-center gap-2 px-3 py-3 border-t border-gray-200/80 dark:border-white/10;
}

.default-layout__sidebar-footer--small {
  @apply flex-col items-center;
}

.default-layout__sidebar-footer--full {
  @apply flex-row;
}

/* Body */
.default-layout__body {
  @apply relative flex-1 w-full h-full bg-gray-50/70 overflow-y-auto;
}

.default-layout__body--dark {
  @apply dark:bg-dark;
}

/* Header */
.default-layout__header {
  @apply sticky top-0 z-30 w-full h-14 px-3 md:pl-6 md:pr-5 bg-white/85 backdrop-blur-md border-b border-gray-200/80;
}

.default-layout__header--dark {
  @apply dark:border-white/10 dark:bg-[#18181b]/85;
}

.default-layout__header-content {
  @apply mx-auto h-full flex justify-between items-center gap-3;
}

.default-layout__header-left {
  @apply flex items-center gap-2 min-w-0 overflow-hidden;
}

.default-layout__header-right {
  @apply flex items-center gap-1 shrink-0;
}

.default-layout__header-toggle {
  @apply w-9! h-9! shrink-0;
}

.default-layout__header-back {
  @apply w-8! h-8! shrink-0;
}

.default-layout__header-title {
  @apply text-sm font-semibold text-gray-900 truncate;
}

.default-layout__header-title--dark {
  @apply dark:text-gray-100;
}

.default-layout__breadcrumb-label {
  @apply text-xs! text-gray-500 font-medium truncate hover:text-gray-900 transition-colors;
}

.default-layout__breadcrumb-label--dark {
  @apply dark:text-gray-400 dark:hover:text-gray-100;
}

/* Content */
.default-layout__content {
  @apply w-full p-4 md:p-6;
}

.default-layout__content-container {
  @apply container mx-auto min-h-[calc(100dvh-104px)];
}

/* Footer */
.default-layout__footer {
  @apply sticky bottom-0 w-full h-18.5 bg-white border-t border-gray-200/80 py-2;
}

.default-layout__footer--dark {
  @apply dark:bg-dark-secondary dark:border-white/10;
}

#layout-footer:empty {
  display: none;
}
</style>
