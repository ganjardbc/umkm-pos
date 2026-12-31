<template>
  <div class="open-shift">
    <!-- Shift is open, held by another cashier -->
    <UiCard v-if="mode === 'taken'" class="w-full max-w-md p-6! sm:p-7! gap-5!">
      <div class="flex items-center gap-3.5 w-full">
        <div class="w-13 h-13 shrink-0 rounded-2xl bg-primary-50 dark:bg-primary-900 flex items-center justify-center text-primary dark:text-primary-200 font-extrabold text-xl">
          {{ ownerInitial }}
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-400">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Shift Berjalan
          </div>
          <h1 class="text-lg font-extrabold text-gray-900 dark:text-gray-50 truncate">
            {{ ownerName }} sedang bertugas
          </h1>
          <p v-if="openedLabel" class="text-xs text-gray-500 dark:text-gray-400">
            Dibuka {{ openedLabel }}
          </p>
        </div>
      </div>

      <div class="rounded-xl bg-gray-50 dark:bg-dark border border-gray-200/80 dark:border-white/10 p-3.5 text-sm text-gray-600 dark:text-gray-300 w-full">
        Minta <b>{{ ownerName }}</b> menambahkan Anda dari menu <b>Shift</b> agar dapat melayani transaksi.
      </div>

      <Button
        label="Muat Ulang"
        icon="pi pi-refresh"
        fluid
        @click="emit('reload')"
      />
    </UiCard>

    <!-- Shift is closed, user has no permission to open -->
    <UiCard v-else-if="!canOpenShift" class="w-full max-w-md p-6! sm:p-7! gap-5! items-center text-center">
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

      <Button
        label="Muat Ulang"
        icon="pi pi-refresh"
        severity="secondary"
        variant="outlined"
        fluid
        @click="emit('reload')"
      />
    </UiCard>

    <!-- Shift is closed, user can open -->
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

      <div
        v-if="suggestedOpening !== null"
        class="w-full rounded-xl bg-gray-50 dark:bg-dark border border-gray-200/80 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-2"
      >
        <span class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas akhir terakhir</span>
        <span class="text-base font-extrabold text-gray-900 dark:text-gray-50">{{ getCurrency(suggestedOpening) }}</span>
      </div>

      <Button
        label="Buka Kasir"
        icon="pi pi-play"
        fluid
        :disabled="!outlet?.id"
        @click="openDialog"
      />
    </UiCard>

    <CashDialog
      v-model:visible="showDialog"
      mode="open"
      :suggested-opening="suggestedOpening"
      :submit="onOpenShift"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { openShift, getLastClosingCash } from '@/modules/cash-session/services/api.ts';
import { CREATE as SHIFT_CREATE } from '@/modules/cash-session/services/rbac.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import CashDialog from '@/modules/cash-session/components/CashDialog.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

const props = withDefaults(
  defineProps<{
    mode?: 'open' | 'taken';
    shiftOwnerName?: string;
    shiftStartTime?: string;
  }>(),
  {
    mode: 'open',
    shiftOwnerName: '',
    shiftStartTime: '',
  },
);

const emit = defineEmits(['shift-opened', 'reload']);

const outlet = getOutlet();
const canOpenShift = computed(() => isHasPermission(SHIFT_CREATE));
const showDialog = ref(false);
const suggestedOpening = ref<number | null>(null);

const ownerName = computed(() => props.shiftOwnerName || 'Penanggung jawab');
const ownerInitial = computed(() => ownerName.value.trim().charAt(0).toUpperCase() || '?');

const openedLabel = computed(() => {
  if (!props.shiftStartTime) return '';
  const started = new Date(props.shiftStartTime);
  if (Number.isNaN(started.getTime())) return '';
  const sameDay = started.toDateString() === new Date().toDateString();
  const timeText = started.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `pukul ${timeText}`;
  const dayText = started.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `${dayText}, pukul ${timeText}`;
});

const loadLastClosingCash = async () => {
  if (!outlet?.id || props.mode !== 'open' || !canOpenShift.value) return;
  try {
    suggestedOpening.value = await getLastClosingCash(outlet.id);
  } catch {
    suggestedOpening.value = null;
  }
};

const openDialog = async () => {
  if (suggestedOpening.value === null && outlet?.id) {
    await loadLastClosingCash();
  }
  showDialog.value = true;
};

// Errors propagate to CashDialog, which shows them and keeps the form open.
const onOpenShift = async (openingCash: number) => {
  const response = await openShift({ outlet_id: outlet.id, opening_cash: openingCash });
  const newShift = response?.data?.data;
  if (newShift?.id) {
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir berhasil dibuka',
    });
    emit('shift-opened', newShift);
  }
  return newShift;
};

onMounted(() => {
  loadLastClosingCash();
});
</script>

<style scoped>
@import "tailwindcss";
@import "@umkm-pos/ui/styles/themes.css";

.open-shift {
  @apply w-full flex items-center justify-center p-4;
  min-height: calc(100dvh - 104px);
}
</style>
