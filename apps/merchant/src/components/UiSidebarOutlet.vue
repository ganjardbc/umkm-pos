<template>
  <div class="ui-sidebar-outlet">
    <div
      class="ui-sidebar-outlet__toggle ui-sidebar-outlet__toggle--dark"
      @click="openOutletMenu"
    >
      <div
        v-if="!isMobile"
        class="flex-1 overflow-hidden flex flex-col min-w-0 max-w-44"
      >
        <div class="text-xs font-semibold text-gray-900 dark:text-gray-100 text-right truncate">
          {{ merchant?.name || '-' }}
        </div>
        <div class="flex items-center justify-end gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 truncate">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span class="truncate">{{ activeOutlet?.name || '-' }}</span>
        </div>
      </div>

      <Avatar
        :image="activeOutlet?.logo"
        :label="activeOutlet?.logo ? undefined : activeOutlet?.name?.charAt(0)?.toUpperCase()"
        size="small"
        shape="square"
        class="ui-sidebar-outlet__avatar shrink-0"
      />

      <i class="text-[10px]! text-gray-400 dark:text-gray-500 pi pi-chevron-down shrink-0" />
    </div>
    <Popover
      ref="opOutletMenu"
      append-to="self"
      class="ui-sidebar-outlet__popper"
    >
      <div class="space-y-2 w-full sm:w-72">
        <div class="px-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          Daftar Outlet
        </div>
        <div class="space-y-1">
          <button
            v-for="(outlet, i) in listOutlet"
            :key="outlet?.outlet?.id || i"
            type="button"
            class="w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors"
            :class="
              activeOutlet.id === outlet?.outlet?.id
                ? 'bg-primary-50 dark:bg-primary-900 cursor-default'
                : 'hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer'
            "
            :disabled="activeOutlet.id === outlet?.outlet?.id"
            @click="onVisitOutlet(outlet)"
          >
            <Avatar
              :image="outlet?.outlet?.logo"
              :label="outlet?.outlet?.logo ? undefined : outlet?.outlet?.name?.charAt(0)?.toUpperCase()"
              size="small"
              shape="square"
              class="ui-sidebar-outlet__avatar shrink-0"
            />
            <div class="flex-1 min-w-0">
              <div class="text-xs font-semibold text-gray-900 dark:text-gray-100 truncate">
                {{ outlet?.outlet?.name || '-' }}
              </div>
              <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                {{ outlet?.role?.name || '-' }}
              </div>
            </div>
            <span
              v-if="activeOutlet.id === outlet?.outlet?.id"
              class="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
            >
              Aktif
            </span>
            <i v-else class="pi pi-arrow-right text-[10px]! text-gray-400 shrink-0" />
          </button>
        </div>
      </div>
    </Popover>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '@/modules/auth/stores/index.ts';
import { removeAuth } from '@/helpers/auth.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getMerchant, getListOutlet, getOutlet, setOutlet } from '@/helpers/auth.ts';
import { getUploadSignedUrl } from '@/services/uploads';

defineProps({
  isCollapsed: {
    type: Boolean,
    default: false,
  },
});

// Device type
const authStore = useAuthStore();
const { deviceType } = storeToRefs(authStore);

const isMobile = computed(() => deviceType.value === 'mobile');

// Personal info
const router = useRouter();
const confirm = useConfirm();

const merchant = computed(() => getMerchant());

const listOutlet = ref(getListOutlet());
const activeOutlet = ref(getOutlet());

const opOutletMenu = ref();
const openOutletMenu = (event) => {
  // Outlets added since the sidebar mounted.
  if (getListOutlet().length !== listOutlet.value.length) {
    listOutlet.value = getListOutlet();
    hydrateOutletLogos();
  }
  opOutletMenu.value.toggle(event);
}

// Methods
const onVisitOutlet = async (outlet) => {
  try {
    await setOutlet(outlet);
    window.location.href = '/landing';
  }
  catch (error) {
    console.error(error);
    showToast({
      type: 'error',
      title: 'Error',
      message: error.message,
    })
  }
};

const hydrateOutletLogos = async () => {
  try {
    if (activeOutlet.value?.logo_upload_id) {
      const activeResponse = await getUploadSignedUrl(activeOutlet.value.logo_upload_id);
      activeOutlet.value.logo = activeResponse?.data?.data?.url || activeOutlet.value.logo;
    }

    const refreshedList = await Promise.all(
      (listOutlet.value || []).map(async (item) => {
        const uploadId = item?.outlet?.logo_upload_id;
        if (!uploadId) return item;

        try {
          const response = await getUploadSignedUrl(uploadId);
          return {
            ...item,
            outlet: {
              ...item.outlet,
              logo: response?.data?.data?.url || item?.outlet?.logo,
            },
          };
        } catch {
          return item;
        }
      }),
    );

    listOutlet.value = refreshedList;
  } catch {
    // Keep original local auth values if re-signing fails.
  }
};

onMounted(() => {
  hydrateOutletLogos();
});
</script>
<style>
@import 'tailwindcss';
@import '@umkm-pos/ui/styles/themes.css';

.ui-sidebar-outlet {
  @apply relative;
}

.ui-sidebar-outlet__toggle {
  @apply flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors;
}

.ui-sidebar-outlet__toggle--dark {
  @apply hover:bg-gray-100/80 dark:hover:bg-white/5;
}

.ui-sidebar-outlet__popper.p-popover {
  position: absolute !important;
  top: calc(100% + 4px) !important;
  right: 0 !important;
  left: auto !important;
  margin: 0 !important;
}

@media (max-width: 639px) {
  .ui-sidebar-outlet__popper.p-popover {
    position: fixed !important;
    top: 60px !important;
    right: 12px !important;
    left: 12px !important;
    width: auto !important;
  }
}

.ui-sidebar-outlet__popper.p-popover:before,
.ui-sidebar-outlet__popper.p-popover:after {
  @apply hidden;
}

.ui-sidebar-outlet__avatar {
  @apply rounded-md overflow-hidden;
}

.ui-sidebar-outlet__avatar img {
  object-fit: cover !important;
}
</style>
