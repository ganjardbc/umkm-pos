<template>
  <div class="open-shift">
    <!-- Shift is open, held by another cashier -->
    <div v-if="mode === 'taken'" class="open-shift__content">
      <div class="w-full flex items-center gap-3">
        <div class="w-12 h-12 shrink-0 rounded-full bg-primary-50 dark:bg-dark flex items-center justify-center text-primary dark:text-primary-400 font-bold text-lg">
          {{ ownerInitial }}
        </div>
        <div class="min-w-0 flex-1">
          <h1 class="text-base font-bold truncate">
            {{ ownerName }} sedang bertugas
          </h1>
          <p v-if="openedLabel" class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Dibuka {{ openedLabel }}
          </p>
        </div>
      </div>

      <Divider class="my-0!" />

      <p class="w-full text-sm text-gray-600 dark:text-gray-300">
        Minta <b>{{ ownerName }}</b> menambahkan Anda dari layar Shift.
      </p>

      <Button
        label="Muat Ulang"
        icon="pi pi-refresh"
        fluid
        @click="emit('reload')"
      />
    </div>

    <!-- Shift is closed, user has no permission to open -->
    <div v-else-if="!canOpenShift" class="open-shift__content">
      <div class="open-shift__icon open-shift__icon--warn">
        <i class="pi pi-lock text-2xl text-amber-600 dark:text-amber-400" />
      </div>

      <div class="space-y-2 text-center">
        <h1 class="text-xl font-bold">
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
    </div>

    <!-- Shift is closed, user can open -->
    <div v-else class="open-shift__content">
      <div class="open-shift__icon open-shift__icon--primary">
        <i class="pi pi-shop text-2xl text-primary dark:text-primary-400" />
      </div>

      <div class="space-y-2 text-center">
        <h1 class="text-xl font-bold">
          Belum bisa berjualan
        </h1>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Buka kasir dulu untuk menerima transaksi
          <template v-if="outlet?.name">
            di <b>{{ outlet.name }}</b>
          </template>.
        </p>
      </div>

      <div
        v-if="suggestedOpening !== null"
        class="w-full pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-sm"
      >
        <span class="text-gray-500 dark:text-gray-400">Kas akhir terakhir</span>
        <span class="font-bold text-gray-900 dark:text-gray-50">{{ getCurrency(suggestedOpening) }}</span>
      </div>

      <Button
        label="Buka Kasir"
        icon="pi pi-play"
        fluid
        :disabled="!outlet?.id"
        @click="openDialog"
      />
    </div>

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
import { openShift, getLastClosingCash } from '@/modules/shift/services/api.ts';
import { CREATE as SHIFT_CREATE } from '@/modules/shift/services/rbac.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getCurrency } from '@umkm-pos/ui/helpers/utils';
import CashDialog from '@/modules/shift/components/CashDialog.vue';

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

.open-shift__content {
  @apply w-full max-w-sm flex flex-col items-center gap-5 p-8 rounded-lg border border-gray-200 bg-white dark:border-dark-secondary dark:bg-dark-secondary;
}

.open-shift__icon {
  @apply w-20 h-20 flex items-center justify-center rounded-full;
}

.open-shift__icon--primary {
  @apply bg-primary-50 dark:bg-dark;
}

.open-shift__icon--warn {
  @apply bg-amber-50 dark:bg-dark;
}
</style>
