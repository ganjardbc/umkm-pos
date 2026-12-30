<template>
  <UiAppShell
    home-path="/landing"
    :logo="defaultLogo"
    :icon="defaultIcon"
    :title="title"
    :is-back="isBack"
    :breadcrumbs="breadcrumbs"
    :device-type="deviceType"
    :sidebar-header-border="false"
  >
    <template #sidebar-menu="{ isCollapsed, navigate }">
      <UiSidebarMenu
        :menus="menus"
        :has-permission="isHasPermission"
        :is-collapsed="isCollapsed"
        @navigate="navigate"
      />
    </template>

    <template #header-right="{ isCollapsed, navigate }">
      <div class="flex items-center gap-1">
        <UiSidebarNotification
          :is-collapsed="isCollapsed"
          @navigate="navigate"
        />
        <UiSidebarProfile
          :login-path="PRP_AUTH"
          :profile-path="PRP_PROFILE"
          :is-collapsed="isCollapsed"
          :badge-severity="shiftRequired ? (isUserInShift ? 'success' : 'danger') : null"
          :status-tag="shiftRequired ? {
            severity: isUserInShift ? 'success' : 'secondary',
            value: isUserInShift ? 'Bertugas' : 'Tidak Bertugas',
          } : null"
          :links="profileLinks"
          @navigate="navigate"
        >
          <template #actions="{ close }">
            <Button
              v-if="canInstall"
              severity="secondary"
              variant="text"
              icon="pi pi-download"
              size="small"
              label="Pasang App"
              fluid
              class="justify-start! items-center!"
              @click="() => { close(); installApp(); }"
            />

            <div class="pt-1">
              <div class="px-2 pb-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                Tampilan
              </div>
              <div
                class="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 dark:bg-dark p-1"
                role="radiogroup"
                aria-label="Tema tampilan"
              >
                <button
                  v-for="option in themeOptions"
                  :key="option.value"
                  type="button"
                  role="radio"
                  :aria-checked="themeMode === option.value"
                  class="flex items-center justify-center gap-1 rounded-md py-1.5 px-1 text-[11px] font-medium cursor-pointer transition-colors"
                  :class="
                    themeMode === option.value
                      ? 'bg-white text-primary shadow-xs dark:bg-dark-secondary dark:text-primary-400'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                  "
                  @click="setThemeMode(option.value)"
                >
                  <i :class="['pi', option.icon, 'text-[11px]!']" />
                  <span>{{ option.label }}</span>
                </button>
              </div>
            </div>
          </template>
        </UiSidebarProfile>
      </div>

      <Divider layout="vertical" class="mx-2!" />

      <UiSidebarOutlet
        :is-collapsed="isCollapsed"
        @navigate="navigate"
      />
    </template>

    <h1
      v-if="showPageTitle"
      class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 mb-4"
    >
      {{ title }}
    </h1>

    <slot />
  </UiAppShell>
</template>

<script lang="ts" setup>
import { onMounted, computed, watch } from "vue";
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';

import defaultIcon from '@/assets/logo.png';
import defaultLogo from '@/assets/insell-logo.png';

import UiAppShell from '@umkm-pos/ui/layouts/UiAppShell.vue';
import UiSidebarMenu from '@umkm-pos/ui/components/UiSidebarMenu.vue';
import UiSidebarProfile from '@umkm-pos/ui/components/UiSidebarProfile.vue';
import { useDarkMode, type ThemeMode } from '@umkm-pos/ui/composables/useDarkMode';

import UiSidebarOutlet from '@/components/UiSidebarOutlet.vue';
import UiSidebarNotification from '@/components/UiSidebarNotification.vue';

import { canInstall, installApp } from '@/helpers/pwa.ts';
import menus from '@/services/menus.ts';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useShift } from '@/modules/shift/composables/useShift.ts';
import { getOutletShift } from '@/modules/shift/services/api.ts';
import { PREFIX_ROUTE_PATH as PRP_AUTH } from '@/modules/auth/services/constants.ts';
import { PREFIX_ROUTE_PATH as PRP_PROFILE } from '@/modules/profile/services/constants.ts';
import { PREFIX_ROUTE_PATH as PRP_MERCHANT } from '@/modules/merchants/services/constants.ts';
import { READ as MERCHANT_READ } from '@/modules/merchants/services/rbac.ts';

const route = useRoute();
const isBack = computed(() => Boolean(route.meta.isBack));
const title = computed(() => String(route.meta.title ?? '-'));
const showPageTitle = computed(() => {
  const name = String(route.name ?? '');
  if (!title.value || title.value === '-') return false;
  if (name === 'dashboard' || name === 'landing' || name === 'cashier') return false;
  if (/(?:-create|-edit|-detail)$/.test(name)) return false;
  if (name.startsWith('settings-')) return false;
  return true;
});
const breadcrumbs = computed(() => Array.isArray(route.meta.breadcrumbs) ? route.meta.breadcrumbs : []);

const outlet = getOutlet();

const { themeMode, setThemeMode, initializeTheme } = useDarkMode();

const themeOptions: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: 'pi-sun' },
  { value: 'dark', label: 'Dark', icon: 'pi-moon' },
  { value: 'system', label: 'System', icon: 'pi-desktop' },
];

const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

// Profile popover links beyond "Profil"; Merchant is permission-gated.
const profileLinks = computed(() => [
  ...(isHasPermission(MERCHANT_READ)
    ? [{ label: 'Merchant', icon: 'pi pi-shop', to: PRP_MERCHANT }]
    : []),
]);

// Computed for Shift
const {
  isUserInShift,
  shiftRequired,
  fetchShiftSetting,
  fetchShift,
  fetchShiftParticipants,
} = useShift();

const fetchOutletShift = async () => {
  fetchShiftSetting(outlet.id);
  try {
    const response = await getOutletShift(outlet.id);
    const shiftData = response?.data?.data || {};
    if (shiftData?.id) {
      await fetchShift({ shiftId: shiftData.id });
      await fetchShiftParticipants({ shiftId: shiftData.id });
    }
  } catch (error) {
    console.error('Failed to fetch outlet shift:', error);
  }
};

// Watch for outlet changes
watch(
  () => outlet?.id,
  (newOutletId) => {
    if (newOutletId) {
      fetchOutletShift();
    }
  },
  { immediate: true },
);

onMounted(() => {
  initializeTheme();
  fetchOutletShift();
});
</script>
