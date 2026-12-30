<template>
  <UiCard>
    <div class="space-y-4">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="space-y-0.5">
          <div class="flex items-center gap-2">
            <h2 class="text-base font-bold text-gray-900 dark:text-gray-50">
              Kasir Bertugas
            </h2>
            <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {{ activeParticipants.length }} aktif
            </span>
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Pengguna yang bertugas dapat memproses transaksi selama shift ini berlangsung.
          </p>
        </div>

        <div
          v-if="isShiftOwner && isShiftOpen"
          class="flex flex-wrap items-center gap-2 shrink-0"
        >
          <Button
            icon="pi pi-user-plus"
            label="Tambah Kasir"
            size="small"
            :disabled="loading"
            @click="openAddDialog"
          />
        </div>
      </div>

      <!-- Empty State -->
      <UiEmptyState
        v-if="participants.length === 0"
        class="py-8!"
        icon="pi pi-users"
        title="Belum ada kasir bertugas"
        description="Tambahkan kasir agar bisa membantu melayani transaksi pada shift ini."
      />

      <!-- Active Participants -->
      <div
        v-else
        class="grid gap-3 md:grid-cols-2 xl:grid-cols-3"
      >
        <div
          v-for="participant in activeParticipants"
          :key="participant.user_id"
          class="flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors"
          :class="
            participant.is_owner
              ? 'border-primary-200 bg-primary-25 dark:border-primary-800 dark:bg-primary-900'
              : 'border-gray-200 bg-gray-50/60 dark:border-gray-800 dark:bg-dark'
          "
        >
          <div class="flex items-start gap-3 min-w-0">
            <div class="relative shrink-0">
              <Avatar
                :label="participant.user_name?.charAt(0)?.toUpperCase() || '?'"
                shape="circle"
                class="w-10! h-10! font-bold!"
                :class="
                  participant.is_owner
                    ? 'bg-primary! text-white!'
                    : 'bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!'
                "
              />
              <span
                class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-dark-secondary"
                aria-hidden="true"
              />
            </div>

            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-semibold text-gray-900 dark:text-gray-50 truncate">
                  {{ participant.user_name }}
                </span>
                <Tag
                  v-if="participant.is_owner"
                  value="Penanggung Jawab"
                  severity="info"
                  class="text-[10px]!"
                />
              </div>

              <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                <span class="inline-flex items-center gap-1">
                  <i class="pi pi-clock text-[10px]!" />
                  {{ formatDateTime(participant.participant_added_at) }}
                </span>
                <span
                  v-if="participant.transaction_count"
                  class="inline-flex items-center gap-1 font-medium text-gray-700 dark:text-gray-300"
                >
                  · {{ participant.transaction_count }} transaksi
                </span>
              </div>
            </div>
          </div>

          <div
            v-if="isShiftOwner && isShiftOpen"
            class="flex items-center justify-end pt-2 border-t"
            :class="
              participant.is_owner
                ? 'border-primary-200 dark:border-primary-800'
                : 'border-gray-200/70 dark:border-gray-800'
            "
          >
            <Button
              v-if="participant.is_owner"
              icon="pi pi-arrow-right-arrow-left"
              label="Serah Terima"
              severity="secondary"
              variant="text"
              size="small"
              :disabled="otherParticipants.length === 0 || loading"
              :title="otherParticipants.length === 0 ? 'Tambahkan kasir lain terlebih dahulu untuk serah terima' : 'Serahkan tanggung jawab shift'"
              @click="showHandoffDialog = true"
            />
            <Button
              v-else
              icon="pi pi-user-minus"
              label="Keluarkan"
              severity="danger"
              variant="text"
              size="small"
              :loading="loading"
              @click="confirmRemoveParticipant(participant)"
            />
          </div>
        </div>
      </div>

      <!-- Removed Participants -->
      <div
        v-if="removedParticipants.length > 0"
        class="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800"
      >
        <div class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          Dikeluarkan ({{ removedParticipants.length }})
        </div>

        <div class="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-200/80 dark:border-gray-800 px-3">
          <div
            v-for="participant in removedParticipants"
            :key="participant.user_id"
            class="flex items-center justify-between gap-3 py-2.5"
          >
            <div class="flex items-center gap-3 min-w-0 opacity-75">
              <Avatar
                :label="participant.user_name?.charAt(0)?.toUpperCase() || '?'"
                shape="circle"
                class="w-8! h-8! text-xs! font-bold! bg-gray-200! text-gray-600! dark:bg-gray-800! dark:text-gray-400! shrink-0"
              />
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-gray-700 dark:text-gray-300 truncate line-through">
                    {{ participant.user_name }}
                  </span>
                  <Tag
                    value="Dikeluarkan"
                    severity="warn"
                    class="text-[10px]!"
                  />
                </div>
                <div class="text-xs text-gray-400">
                  {{ participant.transaction_count ? `${participant.transaction_count} transaksi · ` : '' }}
                  Bergabung {{ formatDateTime(participant.participant_added_at) }}
                </div>
              </div>
            </div>

            <Button
              v-if="isShiftOwner && isShiftOpen"
              icon="pi pi-undo"
              label="Kembalikan"
              severity="secondary"
              variant="outlined"
              size="small"
              :loading="loading"
              @click="confirmRestoreParticipant(participant)"
            />
          </div>
        </div>
      </div>
    </div>
  </UiCard>

  <!-- Add Participant Dialog -->
  <Dialog
    v-model:visible="showAddDialog"
    header="Tambah Kasir Bertugas"
    :modal="true"
    class="w-full max-w-md"
  >
    <div class="space-y-4 pt-1">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        Pilih staf outlet yang ingin ditambahkan untuk membantu transaksi di shift aktif.
      </p>

      <div v-if="!loadingUsers && usersNotInShift.length === 0" class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dark p-4 text-center text-sm text-gray-500 dark:text-gray-400">
        Semua pengguna outlet sudah terdaftar di shift ini.
      </div>

      <UiFormGroup v-else label="Pilih Pengguna" variant="vertical">
        <Select
          v-model="selectedUserId"
          :options="usersNotInShift"
          option-label="name"
          option-value="id"
          placeholder="Cari atau pilih pengguna..."
          filter
          class="w-full"
          :loading="loadingUsers"
        >
          <template #option="{ option }">
            <div class="flex flex-col">
              <span class="text-sm font-medium">{{ option.name }}</span>
              <span v-if="option.username" class="text-xs text-gray-400">@{{ option.username }}</span>
            </div>
          </template>
        </Select>
      </UiFormGroup>

      <div class="flex gap-2 justify-end pt-1">
        <Button
          type="button"
          label="Batal"
          severity="secondary"
          variant="outlined"
          size="small"
          @click="showAddDialog = false"
        />
        <Button
          type="button"
          label="Tambah Kasir"
          icon="pi pi-user-plus"
          size="small"
          :loading="loading"
          :disabled="!selectedUserId"
          @click="handleAddParticipant"
        />
      </div>
    </div>
  </Dialog>

  <!-- Handoff Shift Dialog -->
  <Dialog
    v-model:visible="showHandoffDialog"
    header="Serah Terima Kasir"
    :modal="true"
    class="w-full max-w-md"
  >
    <div class="space-y-4 pt-1">
      <p class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
        Serahkan tanggung jawab penanggung jawab shift kepada kasir bertugas lain. Kasir tujuan akan dapat mengelola kas laci dan menutup shift.
      </p>

      <UiFormGroup label="Kasir tujuan" variant="vertical">
        <Select
          v-model="selectedHandoffUserId"
          :options="otherParticipants"
          option-label="user_name"
          option-value="user_id"
          placeholder="Pilih kasir tujuan"
          class="w-full"
          :disabled="isHandoffComplete"
        />
      </UiFormGroup>

      <label class="flex items-start justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-800 p-3 cursor-pointer">
        <div class="space-y-0.5">
          <div class="text-sm font-medium text-gray-900 dark:text-gray-50">
            Keluarkan saya dari shift
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400">
            Anda tidak lagi menjadi kasir bertugas setelah serah terima selesai.
          </div>
        </div>
        <ToggleSwitch
          v-model="removePreviousOwner"
          :disabled="isHandoffComplete"
          class="shrink-0 mt-0.5"
        />
      </label>

      <div class="flex gap-2 justify-end pt-1">
        <Button
          type="button"
          label="Batal"
          severity="secondary"
          variant="outlined"
          size="small"
          :disabled="isHandoffComplete || loading"
          @click="handleCloseHandoffDialog"
        />
        <Button
          type="button"
          label="Serah Terima"
          icon="pi pi-arrow-right-arrow-left"
          size="small"
          :loading="loading"
          :disabled="!selectedHandoffUserId || isHandoffComplete"
          @click="handleConfirmHandoff"
        />
      </div>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { type Participant, useShift } from '@/modules/shift/composables/useShift.ts';
import { getListUser } from '@/modules/user/services/api.ts';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Select from 'primevue/select';
import ToggleSwitch from 'primevue/toggleswitch';
import Tag from 'primevue/tag';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';

interface User {
  id: string;
  name: string;
  username: string;
}

const props = defineProps({
  shiftId: {
    type: String,
    required: true,
  },
  isShiftOwner: {
    type: Boolean,
    default: false,
  },
  isShiftOpen: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['participant-added', 'participant-removed', 'handoff-complete']);

const { participants, loading, addParticipant, removeParticipant, restoreParticipant, handoffShift } = useShift();

const showAddDialog = ref(false);
const showHandoffDialog = ref(false);
const selectedUserId = ref('');
const selectedHandoffUserId = ref('');
const removePreviousOwner = ref(false);
const isHandoffComplete = ref(false);
const participantToRemove = ref<Participant | null>(null);
const availableUsers = ref<User[]>([]);
const loadingUsers = ref(false);

const activeParticipants = computed(() =>
  (participants.value || [])
    .filter((p: Participant) => !p.participant_removed_at)
    .sort((a: Participant, b: Participant) => Number(b.is_owner) - Number(a.is_owner)),
);

const removedParticipants = computed(() =>
  (participants.value || []).filter((p: Participant) => Boolean(p.participant_removed_at)),
);

const otherParticipants = computed(() =>
  activeParticipants.value.filter((p: Participant) => !p.is_owner),
);

// Filter out users who are already participants
const usersNotInShift = computed(() => {
  const participantIds = new Set(participants.value?.map((p: Participant) => p.user_id) || []);
  return availableUsers.value.filter((user) => !participantIds.has(user.id));
});

const openAddDialog = () => {
  selectedUserId.value = '';
  showAddDialog.value = true;
};

const handleAddParticipant = async () => {
  if (!selectedUserId.value) return;

  try {
    await addParticipant({
      shiftId: props.shiftId,
      userId: selectedUserId.value,
    });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir bertugas berhasil ditambahkan',
    } as any);
    showAddDialog.value = false;
    selectedUserId.value = '';
    emit('participant-added');
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Gagal menambahkan kasir bertugas',
    } as any);
  }
};

const confirmRemoveParticipant = (participant: Participant) => {
  participantToRemove.value = participant;
  showConfirm({
    header: 'Keluarkan Kasir Bertugas',
    message: `Keluarkan ${participant.user_name} dari daftar kasir bertugas?`,
    rejectLabel: 'Batal',
    acceptLabel: 'Keluarkan',
    type: 'warn',
    accept: () => {
      handleRemoveParticipant();
    },
  });
};

const handleRemoveParticipant = async () => {
  if (!participantToRemove.value) return;

  try {
    await removeParticipant({
      shiftId: props.shiftId,
      userId: participantToRemove.value.user_id,
    });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir bertugas berhasil dikeluarkan',
    } as any);
    participantToRemove.value = null;
    emit('participant-removed');
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Gagal mengeluarkan kasir bertugas',
    } as any);
  }
};

const confirmRestoreParticipant = (participant: Participant) => {
  participantToRemove.value = participant;
  showConfirm({
    header: 'Kembalikan Kasir Bertugas',
    message: `Kembalikan ${participant.user_name} ke daftar kasir bertugas?`,
    rejectLabel: 'Batal',
    acceptLabel: 'Kembalikan',
    type: 'info',
    accept: () => {
      handleRestoreParticipant();
    },
  });
};

const handleRestoreParticipant = async () => {
  if (!participantToRemove.value) return;

  try {
    await restoreParticipant({
      shiftId: props.shiftId,
      userId: participantToRemove.value.user_id,
    });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Kasir bertugas berhasil dikembalikan',
    } as any);
    participantToRemove.value = null;
    emit('participant-added');
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Gagal mengembalikan kasir bertugas',
    } as any);
  }
};

const loadAvailableUsers = async () => {
  loadingUsers.value = true;
  try {
    const response = await getListUser({ limit: 100, page: 1 });
    const { data } = response?.data?.data || [];
    availableUsers.value = data.map((user: any) => ({
      id: user.id,
      name: user.name,
      username: user.username,
    }));
  } catch (error) {
    console.error('Failed to load users:', error);
  } finally {
    loadingUsers.value = false;
  }
};

const handleConfirmHandoff = () => {
  const target = otherParticipants.value.find((p: Participant) => p.user_id === selectedHandoffUserId.value);
  showConfirm({
    header: 'Serah Terima Kasir?',
    message: `Serahkan tanggung jawab shift ini kepada ${target?.user_name || 'kasir terpilih'}?`,
    rejectLabel: 'Batal',
    acceptLabel: 'Serah Terima',
    type: 'warn',
    accept: () => {
      handleHandoff();
    },
  });
};

const handleHandoff = async () => {
  if (!selectedHandoffUserId.value) return;

  try {
    await handoffShift({
      shiftId: props.shiftId,
      targetUserId: selectedHandoffUserId.value,
      removePreviousOwner: removePreviousOwner.value,
    });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: 'Serah terima kasir berhasil',
    } as any);

    isHandoffComplete.value = true;
    handleCloseHandoffDialog();
    emit('handoff-complete');
  } catch (error) {
    console.error('Handoff error:', error);
    showToast({
      type: 'error',
      title: 'Gagal',
      message: getErrorMessage(error) || 'Gagal melakukan serah terima kasir',
    } as any);
  }
};

const handleCloseHandoffDialog = () => {
  showHandoffDialog.value = false;
  selectedHandoffUserId.value = '';
  removePreviousOwner.value = false;
  isHandoffComplete.value = false;
};

onMounted(() => {
  loadAvailableUsers();
});
</script>
