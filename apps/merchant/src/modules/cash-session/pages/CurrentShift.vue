<template>
  <div class="w-full space-y-4">
    <!-- 1. Status, Kas Laci shortcut, Tutup Kasir, atau Shift Terakhir / Panduan -->
    <ShiftStatus :outlet-id="outlet?.id" />

    <!-- 2. Kasir Bertugas & Serah Terima (operasional shift berjalan) -->
    <ParticipantManagement
      v-if="isOpen && showStaff"
      :shift-id="currentShift.id"
      :is-shift-owner="isUserOwner"
      :is-shift-open="isOpen"
      @participant-added="reloadStaff"
      @participant-removed="reloadStaff"
      @handoff-complete="onHandoffComplete"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useShift } from '@/modules/cash-session/composables/useShift.ts';
import { getOutlet } from '@/helpers/auth.ts';
import { getListUser } from '@/modules/user/services/api.ts';
import ParticipantManagement from '@/modules/cash-session/components/ParticipantManagement.vue';
import ShiftStatus from '@/modules/cash-session/components/ShiftStatus.vue';

const outlet = getOutlet();

const {
  currentShift,
  participants,
  isUserOwner,
  fetchShift,
  fetchShiftParticipants,
} = useShift();

const isOpen = computed(() => currentShift.status === 'open');

// Kasir Bertugas: shown only when the outlet has more than one user. Counted via the
// existing users list (meta.total); if the user may not read it, fall back to the
// shift's own participants.
const outletUserCount = ref<number | null>(null);
const showStaff = computed(() => (outletUserCount.value ?? participants.value.length) > 1);

const reloadStaff = async () => {
  if (currentShift.id) {
    await fetchShift({ shiftId: currentShift.id });
    await fetchShiftParticipants({ shiftId: currentShift.id });
  }
};
const onHandoffComplete = reloadStaff;

onMounted(async () => {
  try {
    const response = await getListUser({ limit: 1, page: 1 });
    const total = response?.data?.data?.meta?.total;
    outletUserCount.value = typeof total === 'number' ? total : null;
  } catch {
    outletUserCount.value = null;
  }
});
</script>
