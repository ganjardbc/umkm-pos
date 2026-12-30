<template>
  <UiAppShell
    home-path="/landing"
    :logo="defaultLogo"
    :icon="defaultIcon"
    :title="title"
    :is-back="isBack"
    :breadcrumbs="breadcrumbs"
    :device-type="deviceType"
  >
    <template #sidebar-menu="{ isCollapsed, navigate }">
      <UiSidebarMenu
        :menus="menus"
        :has-permission="isHasPermission"
        :is-collapsed="isCollapsed"
        @navigate="navigate"
      />
    </template>

    <template v-if="showShiftFooter" #sidebar-footer="{ isCollapsed, navigate }">
      <UiSidebarShiftStatus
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
          </template>
        </UiSidebarProfile>
      </div>

      <Divider layout="vertical" class="mx-1! h-5!" />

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
import { useDarkMode } from '@umkm-pos/ui/composables/useDarkMode';

import UiSidebarOutlet from '@/components/UiSidebarOutlet.vue';
import UiSidebarNotification from '@/components/UiSidebarNotification.vue';
import UiSidebarShiftStatus from '@/components/UiSidebarShiftStatus.vue';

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
import { READ as SHIFT_READ } from '@/modules/shift/services/rbac.ts';

const route = useRoute();
const isBack = computed(() => Boolean(route.meta.isBack));
const title = computed(() => String(route.meta.title ?? '-'));
const showPageTitle = computed(() => {
  const name = String(route.name ?? '');
  if (!title.value || title.value === '-') return false;
  if (
    name === 'dashboard'
    || name === 'landing'
    || name === 'cashier'
    || name === 'profile'
    || name === 'notification'
    || name === 'shift'
    || name === 'shift-history'
    || name === 'shift-cash'
  ) return false;
  if (/(?:-create|-edit|-detail)$/.test(name)) return false;
  if (name.startsWith('settings-') || name.startsWith('reports-')) return false;
  return true;
});
const breadcrumbs = computed(() => Array.isArray(route.meta.breadcrumbs) ? route.meta.breadcrumbs : []);

const outlet = getOutlet();

const { initializeTheme } = useDarkMode();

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

const showShiftFooter = computed(() => shiftRequired.value && isHasPermission(SHIFT_READ));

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
