<template>
  <div class="w-full max-w-4xl mx-auto space-y-4">
    <!-- Greeting & Active Outlet -->
    <div class="flex items-center justify-between gap-4">
      <div class="min-w-0">
        <p class="text-xs text-gray-500 dark:text-gray-400">{{ greetingText }},</p>
        <h1 class="text-2xl font-extrabold text-gray-900 dark:text-gray-50 truncate">
          {{ firstName }}
        </h1>
      </div>

      <div class="flex items-center gap-3 min-w-0">
        <div class="text-right min-w-0">
          <div class="text-xs font-bold text-gray-900 dark:text-gray-50 truncate">
            {{ merchant?.name || '-' }}
          </div>
          <div class="flex items-center justify-end gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span class="truncate">{{ outlet?.name || '-' }}</span>
          </div>
        </div>
        <div class="w-10 h-10 shrink-0 rounded-full bg-primary-50 dark:bg-dark-secondary flex items-center justify-center text-primary dark:text-primary-400">
          <i class="pi pi-shop text-base!" />
        </div>
      </div>
    </div>

    <!-- Hero Summary Card: Today's Sales (dashboard.read) or Start Cashier CTA -->
    <div
      v-if="canDashboard"
      role="button"
      tabindex="0"
      class="relative overflow-hidden rounded-2xl bg-primary p-6 text-white shadow-sm cursor-pointer transition-opacity hover:opacity-95"
      @click="router.push(PRP_DASHBOARD)"
      @keydown.enter="router.push(PRP_DASHBOARD)"
    >
      <div class="pointer-events-none absolute -top-14 -right-8 w-40 h-40 rounded-full bg-white/15" />
      <div class="pointer-events-none absolute -bottom-12 right-16 w-24 h-24 rounded-full bg-white/15" />

      <div class="relative space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-semibold text-white/90">Penjualan hari ini</span>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
            Dashboard
            <i class="pi pi-chevron-right text-[10px]!" />
          </span>
        </div>

        <div class="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {{ today ? getCurrency(today.sales) : 'Rp—' }}
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-1">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
            <i class="pi pi-shopping-cart text-xs!" />
            {{ today ? today.transactions : '—' }} transaksi
          </span>

          <button
            v-if="lowStockCount > 0"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-600 cursor-pointer hover:bg-red-50"
            @click.stop="router.push({ path: PRP_STOCK, query: { low: '1' } })"
          >
            <i class="pi pi-exclamation-triangle text-xs!" />
            {{ lowStockCount }} stok menipis
            <i class="pi pi-chevron-right text-[10px]!" />
          </button>
        </div>
      </div>
    </div>

    <div
      v-else
      role="button"
      tabindex="0"
      class="relative overflow-hidden rounded-2xl bg-primary p-6 text-white shadow-sm cursor-pointer transition-opacity hover:opacity-95"
      @click="router.push(PRP_CASHIER)"
      @keydown.enter="router.push(PRP_CASHIER)"
    >
      <div class="pointer-events-none absolute -top-14 -right-8 w-40 h-40 rounded-full bg-white/15" />
      <div class="relative space-y-2">
        <div class="text-sm font-semibold text-white/90">Siap berjualan?</div>
        <div class="text-2xl font-extrabold">Mulai Kasir Sekarang</div>
        <div class="pt-1">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
            <i class="pi pi-desktop text-xs!" />
            Mulai Transaksi
            <i class="pi pi-chevron-right text-[10px]!" />
          </span>
        </div>
      </div>
    </div>

    <!-- Kas Laci Card: amber when closed, white with teal accent when open; hidden if shift_required is false -->
    <div
      v-if="canShift && !shiftOff"
      role="button"
      tabindex="0"
      class="flex items-center gap-3.5 rounded-2xl border p-4 cursor-pointer transition-opacity hover:opacity-90"
      :class="
        drawer?.open === false
          ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800'
          : 'bg-white border-gray-200 border-l-4 border-l-primary dark:bg-dark-secondary dark:border-gray-700 dark:border-l-primary-400'
      "
      @click="onTapCashDrawer"
      @keydown.enter="onTapCashDrawer"
    >
      <div
        class="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center"
        :class="
          drawer?.open === false
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
            : 'bg-primary-50 text-primary dark:bg-dark dark:text-primary-400'
        "
      >
        <i class="pi pi-wallet text-lg!" />
      </div>

      <div class="min-w-0 flex-1">
        <div class="text-xs font-semibold text-gray-500 dark:text-gray-400">Kas Laci</div>
        <div
          class="text-base font-extrabold truncate"
          :class="
            drawer?.open === false
              ? 'text-amber-800 dark:text-amber-300'
              : 'text-gray-900 dark:text-gray-50'
          "
        >
          {{ drawerHeadline }}
        </div>
        <div v-if="drawer?.open" class="text-xs text-gray-500 dark:text-gray-400 truncate">
          +{{ formatCash(drawer.cashIn) }} masuk · −{{ formatCash(drawer.cashOut) }} keluar
        </div>
      </div>

      <span
        class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white shrink-0"
        :class="drawer?.open === false ? 'bg-amber-600' : 'bg-primary'"
      >
        {{ drawer?.open === false ? 'Buka' : 'Kelola' }}
        <i class="pi pi-chevron-right text-[10px]!" />
      </span>
    </div>

    <!-- Quick Actions -->
    <div v-if="showQuickActions" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        v-if="showQuickCashier"
        type="button"
        class="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary-50/40 dark:bg-dark-secondary dark:border-gray-700 p-4 text-left cursor-pointer transition-shadow hover:shadow-sm"
        @click="router.push(PRP_CASHIER)"
      >
        <div class="w-10 h-10 shrink-0 rounded-xl bg-primary text-white flex items-center justify-center">
          <i class="pi pi-desktop text-base!" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-gray-900 dark:text-gray-50">Kasir POS</div>
          <div class="text-xs text-gray-500 dark:text-gray-400">Mulai transaksi</div>
        </div>
      </button>

      <button
        v-if="showQuickAddProduct"
        type="button"
        class="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white dark:bg-dark-secondary dark:border-gray-700 p-4 text-left cursor-pointer transition-shadow hover:shadow-sm"
        @click="router.push(`${PRP_PRODUCT}/create`)"
      >
        <div class="w-10 h-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center">
          <i class="pi pi-plus text-base!" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-gray-900 dark:text-gray-50">Tambah Produk</div>
          <div class="text-xs text-gray-500 dark:text-gray-400">Input item baru</div>
        </div>
      </button>

      <button
        v-else-if="showQuickShift"
        type="button"
        class="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white dark:bg-dark-secondary dark:border-gray-700 p-4 text-left cursor-pointer transition-shadow hover:shadow-sm"
        @click="router.push(PRP_SHIFT)"
      >
        <div class="w-10 h-10 shrink-0 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 flex items-center justify-center">
          <i class="pi pi-clock text-base!" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-gray-900 dark:text-gray-50">Shift Kasir</div>
          <div class="text-xs text-gray-500 dark:text-gray-400">Kelola kas aktif</div>
        </div>
      </button>
    </div>

    <!-- Onboarding Steps: check per step, disappears once every step is done -->
    <UiCard v-if="hasPendingSteps">
      <div class="space-y-3">
        <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Langkah Awal
        </div>

        <div class="divide-y divide-gray-200 dark:divide-gray-700">
          <button
            v-for="(step, index) in steps"
            :key="step.to"
            type="button"
            class="w-full flex items-center gap-3 py-3 first:pt-0 last:pb-0 text-left cursor-pointer hover:opacity-80"
            @click="router.push(step.to)"
          >
            <div
              class="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-bold"
              :class="
                step.done
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                  : 'bg-primary-50 text-primary dark:bg-dark dark:text-primary-400'
              "
            >
              <i v-if="step.done" class="pi pi-check text-xs!" />
              <span v-else>{{ index + 1 }}</span>
            </div>

            <div class="min-w-0 flex-1">
              <div
                class="text-sm font-semibold"
                :class="step.done ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-gray-50'"
              >
                {{ step.title }}
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400">
                {{ step.description }}
              </div>
            </div>

            <i class="pi pi-chevron-right text-xs text-gray-400 shrink-0" />
          </button>
        </div>
      </div>
    </UiCard>

    <CashDialog
      v-model:visible="showOpenDialog"
      mode="open"
      :suggested-opening="suggestedOpening"
      :submit="onOpenShift"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getMerchant, getOutlet, getUser, isHasPermission } from '@/helpers/auth.ts';
import { getSalesSummary } from '@/modules/dashboard/services/api.ts';
import { READ as DASHBOARD_READ } from '@/modules/dashboard/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_DASHBOARD } from '@/modules/dashboard/services/constants.ts';
import { getListInventory } from '@/modules/stock/services/api.ts';
import { READ as STOCK_READ } from '@/modules/stock/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_STOCK } from '@/modules/stock/services/constants.ts';
import { getListProduct } from '@/modules/product-lists/services/api.ts';
import { CREATE as PRODUCT_CREATE, READ as PRODUCT_READ } from '@/modules/product-lists/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_PRODUCT } from '@/modules/product-lists/services/constants.ts';
import { getListUser } from '@/modules/user/services/api.ts';
import { CREATE as USER_CREATE } from '@/modules/user/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_USER } from '@/modules/user/services/constants.ts';
import { getListTransaction } from '@/modules/transaction/services/api.ts';
import { CREATE as TRANSACTION_CREATE } from '@/modules/cashier/services/rbac.ts';
import { PREFIX_ROUTE_PATH as PRP_CASHIER } from '@/modules/cashier/services/constants.ts';
import {
  getDetailShift,
  getLastClosingCash,
  getListShift,
  getOutletShiftSetting,
  openShift,
} from '@/modules/shift/services/api.ts';
import { CREATE as SHIFT_CREATE, READ as SHIFT_READ } from '@/modules/shift/services/rbac.ts';
import { PREFIX_ROUTE_NAME as SHIFT_ROUTE_NAME, PREFIX_ROUTE_PATH as PRP_SHIFT } from '@/modules/shift/services/constants.ts';
import { formatCash } from '@/modules/shift/helpers/summary.ts';
import CashDialog from '@/modules/shift/components/CashDialog.vue';

const router = useRouter();
const user = getUser();
const merchant = getMerchant();
const outlet = getOutlet();

const greetingText = computed(() => {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
});

const firstName = computed(() => {
  const name = String(user?.name || '').trim();
  return name.split(/\s+/)[0] || name || 'Pengguna';
});

// Permissions
const canDashboard = computed(() => isHasPermission(DASHBOARD_READ));
const canStockRead = computed(() => isHasPermission(STOCK_READ));
const canShift = computed(() => isHasPermission(SHIFT_READ));
const canOpenShift = computed(() => isHasPermission(SHIFT_CREATE));
const canProductCreate = computed(() => isHasPermission(PRODUCT_CREATE));
const canProductRead = computed(() => isHasPermission(PRODUCT_READ));
const canUserCreate = computed(() => isHasPermission(USER_CREATE));
const canSell = computed(() => isHasPermission(TRANSACTION_CREATE));

// Today's sales snapshot
const today = ref<{ sales: number; transactions: number; lowStock: number } | null>(null);
const lowStockCount = computed(() => today.value?.lowStock ?? 0);

// Cash drawer snapshot
const shiftOff = ref(false);
const drawer = ref<{
  open: boolean;
  expectedCash: number | null;
  cashIn: number;
  cashOut: number;
} | null>(null);

const drawerHeadline = computed(() => {
  if (!drawer.value) return 'Rp—';
  if (!drawer.value.open) return 'Kasir Belum Dibuka';
  if (drawer.value.expectedCash != null) return formatCash(drawer.value.expectedCash);
  return 'Shift Sedang Buka';
});

// Onboarding counts
const counts = ref<{ products?: number; users?: number; sales?: number }>({});

const steps = computed(() =>
  [
    {
      done: (counts.value.products ?? 0) > 0,
      show: canProductCreate.value && counts.value.products !== undefined,
      title: 'Tambah produk pertama',
      description: 'Isi nama, harga, dan stok awal.',
      to: `${PRP_PRODUCT}/create`,
    },
    {
      // The signed-in user is already user #1.
      done: (counts.value.users ?? 0) > 1,
      show: canUserCreate.value && counts.value.users !== undefined,
      title: 'Tambah staf',
      description: 'Buat akun kasir dan atur perannya per outlet.',
      to: `${PRP_USER}/create`,
    },
    {
      done: (counts.value.sales ?? 0) > 0,
      show: canSell.value && canProductRead.value && counts.value.sales !== undefined,
      title: 'Buat transaksi pertama',
      description: 'Buka kasir, pilih produk, lalu bayar.',
      to: PRP_CASHIER,
    },
  ].filter((step) => step.show),
);

const hasPendingSteps = computed(() => steps.value.some((s) => !s.done));

// Quick actions
const showQuickCashier = computed(() => canDashboard.value && canSell.value && canProductRead.value);
const showQuickAddProduct = computed(() => canProductCreate.value);
const showQuickShift = computed(() => !showQuickAddProduct.value && canShift.value);
const showQuickActions = computed(() => showQuickCashier.value || showQuickAddProduct.value || showQuickShift.value);

// Open shift modal directly from Kas Laci card when closed
const showOpenDialog = ref(false);
const suggestedOpening = ref<number | null>(null);

const onTapCashDrawer = async () => {
  if (drawer.value?.open === false) {
    if (canOpenShift.value && outlet?.id) {
      suggestedOpening.value = await getLastClosingCash(outlet.id);
      showOpenDialog.value = true;
    } else {
      router.push(PRP_SHIFT);
    }
    return;
  }
  router.push({ name: `${SHIFT_ROUTE_NAME}-cash` });
};

const onOpenShift = async (openingCash: number) => {
  const response = await openShift({ outlet_id: outlet.id, opening_cash: openingCash });
  const newShift = response?.data?.data;
  if (newShift?.id) {
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir berhasil dibuka',
    });
    await loadDrawer();
  }
  return newShift;
};

const loadToday = async () => {
  if (!canDashboard.value || !outlet?.id) return;
  const dateStr = dayjs().format('YYYY-MM-DD');
  const [summary, stock] = await Promise.all([
    getSalesSummary({ date_from: dateStr, date_to: dateStr, outlet_id: outlet.id }).catch(() => null),
    canStockRead.value
      ? getListInventory({ outlet_id: outlet.id, low_stock_only: true, limit: 1 }).catch(() => null)
      : Promise.resolve(null),
  ]);
  if (!summary) return;
  today.value = {
    sales: Number(summary.total_sales ?? 0),
    transactions: Number(summary.total_transactions ?? 0),
    lowStock: Number(stock?.data?.data?.meta?.total ?? 0),
  };
};

const loadDrawer = async () => {
  if (!canShift.value || !outlet?.id) return;
  try {
    const settingRes = await getOutletShiftSetting(outlet.id).catch(() => null);
    if (settingRes?.data?.data?.shift_required === false) {
      shiftOff.value = true;
      drawer.value = null;
      return;
    }
    shiftOff.value = false;

    const listRes = await getListShift({ outlet_id: outlet.id, status: 'open', page: 1, limit: 1 });
    const openId = listRes?.data?.data?.data?.[0]?.id;
    if (!openId) {
      drawer.value = { open: false, expectedCash: null, cashIn: 0, cashOut: 0 };
      return;
    }

    const detailRes = await getDetailShift(openId);
    const detail = detailRes?.data?.data;
    drawer.value = {
      open: true,
      expectedCash: detail?.expected_cash_live != null ? Number(detail.expected_cash_live) : null,
      cashIn: Number(detail?.total_cash_in ?? 0),
      cashOut: Number(detail?.total_cash_out ?? 0),
    };
  } catch {
    // Keep silent on home snapshot failure
  }
};

const loadOnboardingCounts = async () => {
  if (!outlet?.id) return;
  const [products, users, sales] = await Promise.all([
    canProductCreate.value
      ? getListProduct({ page: 1, limit: 1, outlet_id: outlet.id })
          .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
          .catch(() => undefined)
      : Promise.resolve(undefined),
    canUserCreate.value
      ? getListUser({ page: 1, limit: 1 })
          .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
          .catch(() => undefined)
      : Promise.resolve(undefined),
    canSell.value && canProductRead.value
      ? getListTransaction({ page: 1, limit: 1, outlet_id: outlet.id })
          .then((r) => Number(r?.data?.data?.meta?.total ?? 0))
          .catch(() => undefined)
      : Promise.resolve(undefined),
  ]);
  counts.value = { products, users, sales };
};

onMounted(() => {
  loadToday();
  loadDrawer();
  loadOnboardingCounts();
});
</script>

<style scoped></style>
