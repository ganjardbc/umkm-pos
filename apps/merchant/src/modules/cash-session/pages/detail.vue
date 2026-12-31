<template>
  <div class="w-full space-y-5">
    <!-- Top Bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2.5 min-w-0">
        <Button
          severity="secondary"
          icon="pi pi-arrow-left"
          size="small"
          aria-label="Kembali"
          @click="onBack"
        />
        <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
          Detail Sesi Kasir
        </h1>
        <Tag
          v-if="currentSession?.id"
          :value="currentSession.status === 'open' ? 'Buka' : 'Tutup'"
          :severity="currentSession.status === 'open' ? 'success' : 'secondary'"
        />
        <span
          v-if="currentSession?.closed_by_system"
          class="rounded-full bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
        >
          Otomatis
        </span>
      </div>

      <Button
        v-if="canRecordCash"
        label="Catat Kas"
        icon="pi pi-plus"
        size="small"
        @click="showCashEntry = true"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat detail sesi..." />

    <template v-else-if="currentSession?.id">
      <!-- 2-Column Layout -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <!-- Main Column (Left) -->
        <div class="xl:col-span-2 space-y-5 min-w-0">
          <Information :current-session="currentSession" />

          <CashEntryList :entries="currentSession.cash_entries || []" />
        </div>

        <!-- Sticky Cash Summary Column (Right) -->
        <div class="xl:col-span-1 xl:sticky xl:top-[80px] min-w-0">
          <SessionCashSummary :session="currentSession" />
        </div>
      </div>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :outlet-id="currentSession.outlet_id"
        :submit="(data) => addWalletEntry(currentSession.wallet.id, data)"
        @saved="fetchDetailSession"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/cash-session/components/CashEntryList.vue';
import Information from '@/modules/cash-session/components/Information.vue';
import SessionCashSummary from '@/modules/cash-session/components/SessionCashSummary.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { isHasPermission } from '@/helpers/auth.ts';
import { addWalletEntry, getDetailCashSession } from '@/modules/cash-session/services/api';

const route = useRoute();
const router = useRouter();
const sessionID = computed(() => route.params.id as string);

// Fetch Detail Sesi Kasir
const loading = ref(true);
const currentSession = ref<any>();

const fetchDetailSession = async () => {
  loading.value = true;
  try {
    const response = await getDetailCashSession(sessionID.value);
    const { data, success } = response?.data || {};
    if (success) {
      currentSession.value = data;
    }
  } catch (error) {
    console.error('Failed to fetch session:', error);
  } finally {
    loading.value = false;
  }
};

// Record cash: only into a drawer whose session is still open (the API stays the final guard).
const showCashEntry = ref(false);
const canRecordCash = computed(
  () => currentSession.value?.status === 'open' && isHasPermission('cash_session.update'),
);

const onBack = () => {
  router.back();
};

onMounted(fetchDetailSession);
</script>
