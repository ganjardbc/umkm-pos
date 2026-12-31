<template>
  <div class="w-full space-y-4">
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

    <!-- Responsive 2-Column Overview Grid -->
    <div
      class="grid grid-cols-1 gap-4 items-stretch"
      :class="hasRightColumn ? 'lg:grid-cols-12' : ''"
    >
      <!-- Hero Summary Card: Today's Sales -->
      <div
        class="relative overflow-hidden rounded-2xl bg-primary dark:bg-primary-900 border border-transparent dark:border-primary-800 p-6 text-white shadow-sm flex flex-col justify-between min-h-[168px]"
        :class="hasRightColumn ? 'lg:col-span-7' : ''"
      >
        <div class="pointer-events-none absolute -top-14 -right-8 w-44 h-44 rounded-full bg-white/15 dark:bg-white/5" />
        <div class="pointer-events-none absolute -bottom-12 right-20 w-28 h-28 rounded-full bg-white/15 dark:bg-white/5" />

        <div class="relative space-y-1.5">
          <span class="text-sm font-semibold text-white/90 dark:text-primary-200">Penjualan hari ini</span>
          <div class="text-3xl sm:text-4xl font-extrabold tracking-tight text-white dark:text-gray-50">
            {{ today ? getCurrency(today.sales) : 'Rp—' }}
          </div>
        </div>

        <div class="relative flex flex-wrap items-center gap-2 pt-4">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-white dark:text-gray-100">
            <i class="pi pi-shopping-cart text-xs!" />
            {{ today ? today.transactions : '—' }} transaksi
          </span>

          <button
            v-if="lowStockCount > 0"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-600 cursor-pointer hover:bg-red-50 dark:bg-red-950/70 dark:text-red-300 dark:border dark:border-red-800 dark:hover:bg-red-950"
            @click="router.push({ path: PRP_STOCK, query: { low: '1' } })"
          >
            <i class="pi pi-exclamation-triangle text-xs!" />
            {{ lowStockCount }} stok menipis
            <i class="pi pi-chevron-right text-[10px]!" />
          </button>
        </div>
      </div>

      <!-- Right Column: Kas Laci + Quick Actions -->
      <div
        v-if="hasRightColumn"
        class="lg:col-span-5 flex flex-col gap-3 justify-between"
      >
        <!-- Kas Laci Card -->
        <div
          v-if="showCashDrawer"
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
            <div class="text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">{{ drawerTitle }}</div>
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
            {{ needsDrawer ? 'Pilih' : drawer?.open === false ? 'Buka' : 'Kelola' }}
            <i class="pi pi-chevron-right text-[10px]!" />
          </span>
        </div>

        <!-- Quick Actions -->
        <div
          v-if="showQuickActions"
          class="grid gap-3 flex-1"
          :class="[
            quickActionCount > 1 ? 'grid-cols-2' : 'grid-cols-1',
            // Without the cash drawer card, side-by-side buttons stretch to the hero's height.
            { 'lg:grid-cols-1': !showCashDrawer },
          ]"
        >
          <button
            v-if="showQuickCashier"
            type="button"
            class="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary-50/40 dark:bg-dark-secondary dark:border-gray-700 p-3.5 text-left cursor-pointer transition-all duration-150 hover:shadow-lg dark:hover:shadow-2xl hover:-translate-y-0.5 active:scale-[0.99]"
            @click="router.push(PRP_CASHIER)"
          >
            <div class="w-10 h-10 shrink-0 rounded-xl bg-primary text-white flex items-center justify-center">
              <i class="pi pi-desktop text-base!" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">Kasir POS</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">Mulai transaksi</div>
            </div>
          </button>

          <button
            v-if="showQuickAddProduct"
            type="button"
            class="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white dark:bg-dark-secondary dark:border-gray-700 p-3.5 text-left cursor-pointer transition-all duration-150 hover:shadow-lg dark:hover:shadow-2xl hover:-translate-y-0.5 active:scale-[0.99]"
            @click="router.push(`${PRP_PRODUCT}/create`)"
          >
            <div class="w-10 h-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center">
              <i class="pi pi-plus text-base!" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">Tambah Produk</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">Input item baru</div>
            </div>
          </button>

          <button
            v-else-if="showQuickCashSession"
            type="button"
            class="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white dark:bg-dark-secondary dark:border-gray-700 p-3.5 text-left cursor-pointer transition-all duration-150 hover:shadow-lg dark:hover:shadow-2xl hover:-translate-y-0.5 active:scale-[0.99]"
            @click="router.push(PRP_CASH_SESSION)"
          >
            <div class="w-10 h-10 shrink-0 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 flex items-center justify-center">
              <i class="pi pi-clock text-base!" />
            </div>
            <div class="min-w-0">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">Kasir</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">Kelola kas aktif</div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Supplier debts that are overdue or due within a week -->
    <DueCard v-if="canPurchaseRead && outlet?.id" :outlet-id="outlet.id" />

    <!-- Who has been selling today, with or without a cash drawer -->
    <UiCard v-if="cashiers">
      <div class="space-y-3">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="text-base font-bold text-gray-900 dark:text-gray-50">Kasir aktif hari ini</h2>
          <p class="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
            {{ cashiers.length }} kasir · {{ cashierSales }} transaksi
          </p>
        </div>

        <ul class="divide-y divide-gray-100 dark:divide-gray-800">
          <!-- The figures line up as columns, and drop below the name on phones -->
          <li
            v-for="cashier in cashierRows"
            :key="cashier.cashier_id"
            class="flex flex-wrap items-center gap-x-3 gap-y-3 py-3 first:pt-0 last:pb-0"
          >
            <div
              aria-hidden="true"
              class="w-10 h-10 shrink-0 rounded-full bg-primary-50 dark:bg-primary-900 flex items-center justify-center font-bold text-primary dark:text-primary-200"
            >
              {{ cashier.name.trim().charAt(0).toUpperCase() }}
            </div>
            <div class="min-w-0 flex-1 truncate text-sm font-bold text-gray-900 dark:text-gray-50" :title="cashier.name">
              {{ cashier.name }}
            </div>

            <dl class="grid w-full grid-cols-2 gap-3 sm:w-auto sm:grid-cols-[6rem_9rem_9rem_5rem] sm:text-right tabular-nums">
              <div v-for="stat in cashierStats(cashier)" :key="stat.label">
                <dt class="text-[11px] text-gray-500 dark:text-gray-400">{{ stat.label }}</dt>
                <dd class="text-sm font-bold text-gray-900 dark:text-gray-50">{{ stat.value }}</dd>
              </div>
            </dl>
          </li>
        </ul>
      </div>
    </UiCard>

    <!-- Onboarding Steps: check per step, disappears once every step is done -->
    <UiCard v-if="hasPendingSteps">
      <div class="space-y-3">
        <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Langkah Awal
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            v-for="(step, index) in steps"
            :key="step.to"
            type="button"
            class="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-left cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-dark"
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
                class="text-sm font-semibold truncate"
                :class="step.done ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-gray-50'"
              >
                {{ step.title }}
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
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
      :previous-uncounted="previousUncounted"
      :submit="onOpenSession"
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
import { getCashiersToday, getSalesSummary, type CashierToday } from '@/modules/dashboard/services/api.ts';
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
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { CREATE as CASH_SESSION_CREATE, READ as CASH_SESSION_READ } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_NAME as CASH_SESSION_ROUTE_NAME, PREFIX_ROUTE_PATH as PRP_CASH_SESSION } from '@/modules/cash-session/services/constants.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import DueCard from '@/modules/purchase/components/DueCard.vue';
import { READ as PURCHASE_READ } from '@/modules/purchase/services/rbac.ts';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';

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
const canStockRead = computed(() => isHasPermission(STOCK_READ));
const canCashSession = computed(() => isHasPermission(CASH_SESSION_READ));
const canOpenSession = computed(() => isHasPermission(CASH_SESSION_CREATE));
const canProductCreate = computed(() => isHasPermission(PRODUCT_CREATE));
const canProductRead = computed(() => isHasPermission(PRODUCT_READ));
const canUserCreate = computed(() => isHasPermission(USER_CREATE));
const canPurchaseRead = computed(() => isHasPermission(PURCHASE_READ));
const canSell = computed(() => isHasPermission(TRANSACTION_CREATE));

// Today's sales snapshot
const today = ref<{ sales: number; transactions: number; lowStock: number } | null>(null);
const lowStockCount = computed(() => today.value?.lowStock ?? 0);

// Cash drawer snapshot
const {
  session,
  cashSessionRequired,
  suggestedOpening,
  previousUncounted,
  loadError: drawerError,
  drawers,
  drawerId,
  needsDrawer,
  load: loadCashSession,
  open: openCashSession,
} = useCashSession();
const cashSessionOff = ref(false);
const drawer = ref<{
  open: boolean;
  expectedCash: number | null;
  cashIn: number;
  cashOut: number;
} | null>(null);

const showCashDrawer = computed(() => canCashSession.value && !cashSessionOff.value);

const drawerTitle = computed(() => {
  const chosen = drawers.value.length > 1 && drawers.value.find((d) => d.id === drawerId.value);
  return chosen ? `Kas Laci · ${chosen.name}` : 'Kas Laci';
});

const drawerHeadline = computed(() => {
  if (!drawer.value) return 'Rp—';
  if (needsDrawer.value) return 'Pilih Laci Kasir';
  if (!drawer.value.open) return 'Kasir Belum Dibuka';
  if (drawer.value.expectedCash != null) return formatCash(drawer.value.expectedCash);
  return 'Kasir Sedang Buka';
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
      description: 'Buat akun kasir dan atur perannya.',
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
const showQuickCashier = computed(() => canSell.value && canProductRead.value);
const showQuickAddProduct = computed(() => canProductCreate.value);
const showQuickCashSession = computed(() => !showQuickAddProduct.value && !showQuickCashier.value && canCashSession.value);
const quickActionCount = computed(
  () => Number(showQuickCashier.value) + Number(showQuickAddProduct.value || showQuickCashSession.value),
);
const showQuickActions = computed(() => quickActionCount.value > 0);
const hasRightColumn = computed(() => showCashDrawer.value || showQuickActions.value);

// Open-drawer modal directly from Kas Laci card when closed
const showOpenDialog = ref(false);

const onTapCashDrawer = async () => {
  if (drawer.value?.open === false) {
    if (canOpenSession.value && outlet?.id && !needsDrawer.value) {
      showOpenDialog.value = true;
    } else {
      router.push(PRP_CASH_SESSION);
    }
    return;
  }
  router.push({ name: `${CASH_SESSION_ROUTE_NAME}-cash` });
};

const onOpenSession = async (openingCash: number) => {
  const opened = await openCashSession(outlet.id, openingCash);
  if (opened?.id) {
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir berhasil dibuka',
    });
    await loadDrawer();
  }
  return opened;
};

const loadToday = async () => {
  if (!outlet?.id) return;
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

const cashiers = ref<CashierToday[] | null>(null);

const cashierSales = computed(() =>
  (cashiers.value ?? []).reduce((sum, c) => sum + c.total_transactions, 0),
);
// Before the first sale a blank row keeps the card's shape.
const cashierRows = computed(() =>
  cashiers.value?.length
    ? cashiers.value
    : [{ cashier_id: '-', name: '-', total_transactions: 0, total_sales: 0, last_transaction_at: '' }],
);
const cashierStats = (cashier: CashierToday) => {
  const count = cashier.total_transactions;
  return [
    { label: 'Transaksi', value: count },
    { label: 'Penjualan', value: formatCash(cashier.total_sales) },
    { label: 'Rata-rata', value: formatCash(count ? cashier.total_sales / count : 0) },
    { label: 'Terakhir', value: cashier.last_transaction_at ? dayjs(cashier.last_transaction_at).format('HH:mm') : '-' },
  ];
};

const loadCashiers = async () => {
  if (!outlet?.id) return;
  // Stays hidden on failure, like the other dashboard snapshots.
  cashiers.value = await getCashiersToday(outlet.id).catch(() => null);
};

const loadDrawer = async () => {
  if (!canCashSession.value || !outlet?.id) return;
  await loadCashSession(outlet.id);
  // Keep silent on dashboard snapshot failure
  if (drawerError.value) return;
  cashSessionOff.value = !cashSessionRequired.value;
  drawer.value = cashSessionOff.value
    ? null
    : {
        open: Boolean(session.value),
        expectedCash: session.value?.expected_cash_live ?? null,
        cashIn: Number(session.value?.total_cash_in ?? 0),
        cashOut: Number(session.value?.total_cash_out ?? 0),
      };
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
  loadCashiers();
  loadDrawer();
  loadOnboardingCounts();
});
</script>
