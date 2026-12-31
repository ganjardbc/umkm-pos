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

    <template v-if="showCashFooter" #sidebar-footer="{ isCollapsed, navigate }">
      <UiSidebarCashSession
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
import { onMounted, computed } from "vue";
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
import UiSidebarCashSession from '@/components/UiSidebarCashSession.vue';

import { canInstall, installApp } from '@/helpers/pwa.ts';
import menus from '@/services/menus.ts';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { PREFIX_ROUTE_PATH as PRP_AUTH } from '@/modules/auth/services/constants.ts';
import { PREFIX_ROUTE_PATH as PRP_PROFILE } from '@/modules/profile/services/constants.ts';
import { READ as CASH_SESSION_READ } from '@/modules/cash-session/services/rbac.ts';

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
    || name === 'cash-session'
    || name === 'cash-session-history'
    || name === 'cash-session-cash'
    || name === 'stock-opname'
    || name === 'wallet-manage'
    || name === 'wallet-categories'
    || name === 'wallet-cash-flow'
    || name === 'purchase-suppliers'
    || name === 'purchase-report'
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

const { cashSessionRequired, load } = useCashSession();

const showCashFooter = computed(() => cashSessionRequired.value && isHasPermission(CASH_SESSION_READ));

onMounted(() => {
  initializeTheme();
  if (isHasPermission(CASH_SESSION_READ)) load(outlet?.id);
});
</script>
