<template>
  <div class="max-w-2xl mx-auto space-y-5">
    <!-- Loading State -->
    <UiLoading v-if="loading" message="Memuat merchant..." />

    <!-- Error State -->
    <UiCard v-else-if="loadError">
      <div class="flex flex-col items-center gap-3 py-6 text-center">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ loadError }}
        </p>
        <Button
          label="Coba Lagi"
          icon="pi pi-refresh"
          size="small"
          @click="fetchDetail"
        />
      </div>
    </UiCard>

    <template v-else-if="merchantDetail">
      <!-- Hero Identity (no card wrapper, round logo on right — mirrors profile) -->
      <div class="flex items-center justify-between gap-4 px-1 py-1">
        <div class="min-w-0 flex-1 space-y-1">
          <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
            {{ merchantDetail.name }}
          </h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 truncate">
            Profil Merchant
          </p>
          <button
            v-if="isCanUpdate"
            type="button"
            class="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700 transition-opacity hover:opacity-80 cursor-pointer dark:bg-primary-900 dark:text-primary-200"
            @click="onEdit"
          >
            <span>Ubah Merchant</span>
            <i class="pi pi-chevron-right text-[10px]!" />
          </button>
        </div>

        <Avatar
          :image="merchantDetail.logo || undefined"
          :label="merchantDetail.logo ? undefined : merchantDetail.name?.charAt(0)?.toUpperCase()"
          shape="circle"
          class="merchant-logo shrink-0 w-17! h-17! text-2xl! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
        />
      </div>

      <!-- Informasi Merchant -->
      <UiCard>
        <div class="space-y-1">
          <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 pb-2">
            Informasi Merchant
          </h2>
          <div class="divide-y divide-gray-100 dark:divide-gray-800">
            <div
              v-for="item in merchantInfo"
              :key="item.label"
              class="flex items-start gap-3 py-2.5 first:pt-1 last:pb-0"
            >
              <div
                class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center mt-0.5"
                :class="item.badgeClass"
              >
                <i :class="[item.icon, 'text-sm!']" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-gray-500 dark:text-gray-400">
                  {{ item.label }}
                </div>
                <div
                  class="text-sm font-medium text-gray-900 dark:text-gray-50"
                  :class="item.multiline ? 'whitespace-pre-line break-words' : 'truncate'"
                >
                  {{ item.value }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </UiCard>
      <!-- Daftar Outlet -->
      <UiCard v-if="isCanReadOutlet">
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2 pb-2">
            <h2 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Daftar Outlet
              <span v-if="!loadingOutlets && outlets.length" class="font-semibold">
                ({{ outlets.length }})
              </span>
            </h2>
            <button
              type="button"
              class="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-primary-400 hover:opacity-80 cursor-pointer"
              @click="router.push({ name: OUTLET_ROUTE_NAME })"
            >
              <span>Kelola</span>
              <i class="pi pi-chevron-right text-[10px]!" />
            </button>
          </div>

          <div v-if="loadingOutlets" class="flex justify-center py-6">
            <i class="pi pi-spin pi-spinner text-xl text-gray-400" />
          </div>

          <div
            v-else-if="outlets.length === 0"
            class="flex flex-col items-center gap-2 py-6 text-center"
          >
            <p class="text-sm text-gray-500 dark:text-gray-400">
              Belum ada outlet terdaftar.
            </p>
            <Button
              v-if="isCanCreateOutlet"
              label="Tambah Outlet"
              icon="pi pi-plus"
              size="small"
              severity="secondary"
              variant="outlined"
              @click="router.push({ name: `${OUTLET_ROUTE_NAME}-create` })"
            />
          </div>

          <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
            <button
              v-for="item in outlets"
              :key="item.id"
              type="button"
              class="w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-xl text-left cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
              @click="router.push({ name: `${OUTLET_ROUTE_NAME}-detail`, params: { id: item.id } })"
            >
              <div class="w-10 h-10 shrink-0 rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
                <i class="pi pi-building text-base!" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                    {{ item.name }}
                  </span>
                  <span
                    v-if="item.id === activeOutletId"
                    class="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    Aktif
                  </span>
                  <span
                    v-else-if="item.is_active === false"
                    class="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                  >
                    Nonaktif
                  </span>
                </div>
                <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {{ item.address || item.phone || 'Belum ada alamat' }}
                </div>
              </div>
              <i class="pi pi-chevron-right text-xs! text-gray-400 dark:text-gray-500 shrink-0" />
            </button>
          </div>
        </div>
      </UiCard>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getMerchant, getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { getDetailMerchants } from '@/modules/merchants/services/api.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/merchants/services/constants.ts';
import { UPDATE } from '@/modules/merchants/services/rbac.ts';
import { getListOutlet } from '@/modules/outlet/services/api.ts';
import { PREFIX_ROUTE_NAME as OUTLET_ROUTE_NAME } from '@/modules/outlet/services/constants.ts';
import { CREATE as OUTLET_CREATE, READ as OUTLET_READ } from '@/modules/outlet/services/rbac.ts';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const router = useRouter();

// The logged-in user's own merchant; the API rejects any other merchant id.
const merchantID = computed(() => getMerchant()?.id as string);
const activeOutletId = computed(() => getOutlet()?.id as string | undefined);

// RBAC
const isCanUpdate = computed(() => isHasPermission(UPDATE));
const isCanReadOutlet = computed(() => isHasPermission(OUTLET_READ));
const isCanCreateOutlet = computed(() => isHasPermission(OUTLET_CREATE));

// Merchant
const merchantDetail = ref<any>(null);
const loading = ref(true);
const loadError = ref('');

// Outlets
const outlets = ref<any[]>([]);
const loadingOutlets = ref(false);

const merchantInfo = computed(() => {
  if (!merchantDetail.value) return [];
  return [
    {
      label: 'Nama Merchant',
      value: merchantDetail.value.name || '-',
      icon: 'pi pi-shop',
      badgeClass: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400',
      multiline: false,
    },
    {
      label: 'Nomor Telepon',
      value: merchantDetail.value.phone || '-',
      icon: 'pi pi-phone',
      badgeClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
      multiline: false,
    },
    {
      label: 'Alamat',
      value: merchantDetail.value.address || '-',
      icon: 'pi pi-map-marker',
      badgeClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
      multiline: true,
    },
  ];
});

const fetchDetail = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const response = await getDetailMerchants(merchantID.value);
    const { data } = response?.data || {};
    merchantDetail.value = data || null;
  } catch (error) {
    const message = getErrorMessage(error) || 'Terjadi kesalahan saat memuat merchant.';
    loadError.value = message;
    showToast({
      type: 'error',
      title: 'Gagal memuat merchant.',
      message,
    });
  } finally {
    loading.value = false;
  }
};

const fetchOutlets = async () => {
  if (!isCanReadOutlet.value) return;
  loadingOutlets.value = true;
  try {
    const response = await getListOutlet({ page: 1, limit: 50 });
    outlets.value = response?.data?.data?.data || [];
  } catch {
    outlets.value = [];
  } finally {
    loadingOutlets.value = false;
  }
};

const onEdit = () => {
  router.push({ name: `${PREFIX_ROUTE_NAME}-edit` });
};

onMounted(() => {
  fetchDetail();
  fetchOutlets();
});
</script>

<style scoped>
.merchant-logo:deep(img) {
  object-fit: cover;
}
</style>
