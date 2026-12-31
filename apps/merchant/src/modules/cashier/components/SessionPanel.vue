<template>
  <div class="w-full space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">Kasir</h1>
      <Button
        v-if="canReadSessions && cashSessionRequired"
        severity="secondary"
        variant="outlined"
        icon="pi pi-history"
        size="small"
        label="Riwayat"
        @click="router.push({ name: `${CASH_SESSION_ROUTE_NAME}-history` })"
      />
    </div>

    <SessionStatus :outlet-id="outletId" />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { isHasPermission } from '@/helpers/auth.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import SessionStatus from '@/modules/cash-session/components/SessionStatus.vue';
import { PREFIX_ROUTE_NAME as CASH_SESSION_ROUTE_NAME } from '@/modules/cash-session/services/constants.ts';
import { READ } from '@/modules/cash-session/services/rbac.ts';

defineProps<{ outletId: string }>();

const router = useRouter();
const canReadSessions = isHasPermission(READ);
const { cashSessionRequired } = useCashSession();
</script>
