<template>
  <div class="open-session">
    <!-- Several drawers and this device has not picked one -->
    <UiCard v-if="needsDrawer" class="w-full max-w-md p-6! sm:p-7! gap-5!">
      <div class="space-y-1.5">
        <h1 class="text-xl font-extrabold text-gray-900 dark:text-gray-50">
          Pilih Laci Kasir
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Outlet ini punya lebih dari satu laci. Pilih laci yang dipakai perangkat ini; pilihannya akan diingat.
        </p>
      </div>
      <DrawerSelect class="w-full" />
    </UiCard>

    <!-- Session is closed, user has no permission to open -->
    <UiCard v-else-if="!canOpenSession" class="w-full max-w-md p-6! sm:p-7! gap-5! items-center text-center">
      <div class="w-16 h-16 flex items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 ring-1 ring-amber-200/70 dark:ring-amber-900/50">
        <i class="pi pi-lock text-2xl! text-amber-600 dark:text-amber-400" />
      </div>

      <div class="space-y-1.5">
        <h1 class="text-xl font-extrabold text-gray-900 dark:text-gray-50">
          Kasir Belum Tersedia
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Kasir belum dibuka, dan akun Anda tidak memiliki akses untuk membukanya. Hubungi pemilik outlet.
        </p>
      </div>

      <DrawerSelect class="w-full" />

      <Button
        label="Muat Ulang"
        icon="pi pi-refresh"
        severity="secondary"
        variant="outlined"
        fluid
        @click="refresh"
      />
    </UiCard>

    <!-- Session is closed, user can open -->
    <UiCard v-else class="w-full max-w-md p-6! sm:p-7! gap-5!">
      <div class="flex items-start justify-between gap-4 w-full">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div
            v-if="outlet?.name"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-100 dark:bg-dark border border-gray-200/80 dark:border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300"
          >
            <i class="pi pi-shop text-[10px]!" />
            <span class="truncate">{{ outlet.name }}</span>
          </div>
          <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
            Kasir Belum Dibuka
          </h1>
          <p class="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
            Buka kasir dulu dan catat kas awal di laci untuk mulai menerima transaksi.
          </p>
        </div>

        <div class="w-13 h-13 shrink-0 rounded-2xl bg-primary-50 dark:bg-primary-900 flex items-center justify-center">
          <i class="pi pi-wallet text-2xl! text-primary dark:text-primary-200" />
        </div>
      </div>

      <DrawerSelect class="w-full" />

      <div
        v-if="lastClosingCash !== null"
        class="w-full rounded-xl bg-gray-50 dark:bg-dark border border-gray-200/80 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-2"
      >
        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas akhir terakhir</span>
        <span class="text-base font-extrabold text-gray-900 dark:text-gray-50">{{ getCurrency(lastClosingCash) }}</span>
      </div>

      <Button
        label="Buka Kasir"
        icon="pi pi-play"
        fluid
        :disabled="!outlet?.id"
        @click="showDialog = true"
      />
    </UiCard>

    <CashDialog
      v-model:visible="showDialog"
      mode="open"
      :suggested-opening="suggestedOpening"
      :previous-uncounted="previousUncounted"
      :submit="onOpenSession"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { CREATE } from '@/modules/cash-session/services/rbac.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

const outlet = getOutlet();
const canOpenSession = computed(() => isHasPermission(CREATE));
const showDialog = ref(false);
const { needsDrawer, lastClosingCash, suggestedOpening, previousUncounted, open, refresh } = useCashSession();

const onOpenSession = async (openingCash: number) => {
  const session = await open(outlet.id, openingCash);
  showToast({ type: 'success', title: 'Sukses', message: 'Kasir berhasil dibuka' });
  return session;
};
</script>

<style scoped>
@import "tailwindcss";
@import "@umkm-pos/ui/styles/themes.css";

.open-session {
  @apply w-full flex items-center justify-center p-4;
  min-height: calc(100dvh - 104px);
}
</style>
