<template>
  <div class="space-y-2.5">
    <!-- Top row: title + desktop actions -->
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Kasir
        </h1>

        <DrawerSelect size="small" />

        <RouterLink
          v-if="session"
          :to="cashRoute"
          title="Lihat kas laci"
          class="hidden sm:inline-flex items-center gap-2 rounded-full border border-gray-200/90 bg-white px-3 py-1 text-xs shadow-2xs dark:border-white/10 dark:bg-dark-secondary min-w-0 max-w-full transition-opacity hover:opacity-80"
        >
          <span class="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-gray-50 min-w-0">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span class="truncate max-w-32">{{ session.opened_by?.name || 'Buka' }}</span>
          </span>
          <span class="text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="text-gray-500 dark:text-gray-400 shrink-0">
            {{ formatTime(session.opened_at) }}
          </span>
          <span class="text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="text-gray-500 dark:text-gray-400 shrink-0">
            {{ session.total_transactions || 0 }} trx
          </span>
          <span class="hidden 2xl:inline text-gray-300 dark:text-white/15 shrink-0">•</span>
          <span class="hidden 2xl:inline text-gray-500 dark:text-gray-400 shrink-0">
            Kas {{ formatCash(session.opening_cash) }}
          </span>
          <i class="pi pi-chevron-right text-[10px]! text-gray-400 shrink-0" />
        </RouterLink>

        <Button
          v-if="canRead && cashSessionRequired"
          icon="pi pi-history"
          size="small"
          severity="secondary"
          variant="text"
          aria-label="Riwayat kasir"
          title="Riwayat kasir"
          @click="router.push({ name: `${CASH_SESSION_ROUTE_NAME}-history` })"
        />
      </div>

      <!-- Desktop / Tablet actions -->
      <div
        v-if="session && canUpdate"
        class="hidden sm:flex items-center gap-2 shrink-0"
      >
        <Button
          label="Catat Kas"
          icon="pi pi-wallet"
          size="small"
          severity="secondary"
          variant="outlined"
          @click="showCashEntry = true"
        />
        <Button
          label="Tutup Kasir"
          icon="pi pi-lock"
          size="small"
          severity="danger"
          variant="outlined"
          @click="startClose"
        />
      </div>
    </div>

    <Message
      v-if="overdueFor"
      severity="warn"
      icon="pi pi-exclamation-triangle"
    >
      Kasir sudah terbuka {{ overdueFor }}. Tutup kasir bila jam jualan sudah selesai.
    </Message>

    <!-- Mobile compact session card + 2-column fluid actions -->
    <div
      v-if="session"
      class="sm:hidden space-y-2"
    >
      <RouterLink
        :to="cashRoute"
        title="Lihat kas laci"
        class="block rounded-xl border border-gray-200/90 bg-white px-3 py-2.5 dark:border-white/10 dark:bg-dark-secondary space-y-1.5"
      >
        <div class="flex items-center justify-between gap-2 min-w-0">
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-gray-50 min-w-0">
            <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span class="truncate">{{ session.opened_by?.name || 'Kasir Buka' }}</span>
          </span>
          <span class="text-[11px] font-medium text-gray-500 dark:text-gray-400 shrink-0">
            {{ formatTime(session.opened_at) }}
          </span>
        </div>

        <div class="flex items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400">
          <span class="inline-flex items-center gap-1">
            <i class="pi pi-shopping-cart text-[10px]!" />
            {{ session.total_transactions || 0 }} trx
          </span>
          <span class="inline-flex items-center gap-1">
            <i class="pi pi-wallet text-[10px]!" />
            Kas {{ formatCash(session.opening_cash) }}
          </span>
          <i class="pi pi-chevron-right text-[10px]! ml-auto" />
        </div>
      </RouterLink>

      <div
        v-if="canUpdate"
        class="grid grid-cols-2 gap-2 w-full"
      >
        <Button
          label="Catat Kas"
          icon="pi pi-wallet"
          size="small"
          severity="secondary"
          variant="outlined"
          fluid
          @click="showCashEntry = true"
        />
        <Button
          label="Tutup Kasir"
          icon="pi pi-lock"
          size="small"
          severity="danger"
          variant="outlined"
          fluid
          @click="startClose"
        />
      </div>
    </div>

    <!-- Kept outside the v-ifs above: the close summary must survive the session ending. -->
    <CashEntryDialog
      v-model:visible="showCashEntry"
      :outlet-id="outlet.id"
      :submit="(data) => addWalletEntry(session!.wallet.id, data)"
      @saved="refresh"
    />
    <CashDialog
      v-model:visible="showClose"
      mode="close"
      :unpaid-count="unpaidCount"
      :submit="onClose"
      @update:visible="(v: boolean) => !v && refresh()"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { READ, UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_NAME as CASH_SESSION_ROUTE_NAME } from '@/modules/cash-session/services/constants.ts';
import { formatSessionDuration, isSessionOverdue } from '@/modules/cash-session/helpers/summary.ts';
import { addWalletEntry, closeCashSession, getUnpaidCount } from '@/modules/cash-session/services/api.ts';
import { formatCash } from '@/modules/cash-session/services/cash.ts';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
import { formatTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';

const router = useRouter();
const outlet = getOutlet();
const cashRoute = { name: `${CASH_SESSION_ROUTE_NAME}-cash` };
const canRead = isHasPermission(READ);
const { session, cashSessionRequired, refresh } = useCashSession();

// Checked again on every status refresh, so after each sale.
const overdueFor = computed(() => {
  const openedAt = session.value?.opened_at;
  const now = Date.now();
  return openedAt && isSessionOverdue(openedAt, now) ? formatSessionDuration(openedAt, now) : '';
});

const canUpdate = computed(() => isHasPermission(UPDATE));
const showCashEntry = ref(false);
const showClose = ref(false);
const unpaidCount = ref<number | null>(null);
const startClose = async () => {
  unpaidCount.value = await getUnpaidCount(outlet.id);
  showClose.value = true;
};

// The status is refreshed when the dialog closes, so its summary stays on screen.
const onClose = async (closingCash: number) => {
  const response = await closeCashSession(session.value!.id, { closing_cash: closingCash });
  showToast({ type: 'success', title: 'Sukses', message: 'Kasir berhasil ditutup' });
  return response?.data?.data;
};
</script>
