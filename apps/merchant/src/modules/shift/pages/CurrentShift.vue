<template>
  <div class="w-full space-y-4">
    <!-- 1. Status, Kas Laci shortcut, Tutup Kasir, atau Shift Terakhir / Panduan -->
    <ShiftStatus :outlet-id="outlet?.id" />

    <!-- 2. Kasir Bertugas & Serah Terima (operasional shift berjalan) -->
    <template v-if="isOpen">
      <UiCard v-if="showStaff">
        <div class="w-full flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div class="space-y-1">
            <h2 class="text-lg font-semibold">Kasir Bertugas</h2>
            <div class="text-sm text-gray-500 dark:text-gray-400">
              {{ activeStaffNames || 'Belum ada kasir bertugas.' }}
            </div>
          </div>
          <Button
            :label="showStaffManager ? 'Sembunyikan' : 'Kelola dan Serah Terima'"
            severity="secondary"
            size="small"
            @click="showStaffManager = !showStaffManager"
          />
        </div>
      </UiCard>

      <ParticipantManagement
        v-if="showStaff && showStaffManager"
        :shift-id="currentShift.id"
        :is-shift-owner="isUserOwner"
        :is-shift-open="isOpen"
        @participant-added="reloadStaff"
        @participant-removed="reloadStaff"
        @handoff-complete="onHandoffComplete"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useShift } from '@/modules/shift/composables/useShift.ts';
import { getOutlet } from '@/helpers/auth.ts';
import { getListUser } from '@/modules/user/services/api.ts';
import ParticipantManagement from '@/modules/shift/components/ParticipantManagement.vue';
import ShiftStatus from '@/modules/shift/components/ShiftStatus.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';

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
const showStaffManager = ref(false);
const activeStaffNames = computed(() =>
  participants.value
    .filter((p: any) => !p.participant_removed_at)
    .map((p: any) => p.user_name)
    .join(', '),
);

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
