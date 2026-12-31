<template>
  <div class="w-full space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Buka/Tutup Kasir
      </h1>
      <Button
        severity="secondary"
        variant="outlined"
        icon="pi pi-history"
        size="small"
        label="Riwayat"
        @click="router.push({ name: `${PREFIX_ROUTE_NAME}-history` })"
      />
    </div>

    <ShiftStatus :outlet-id="outlet?.id" />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { PREFIX_ROUTE_NAME } from '@/modules/cash-session/services/constants.ts';
import ShiftStatus from '@/modules/cash-session/components/ShiftStatus.vue';
import { getOutlet } from '@/helpers/auth.ts';

const router = useRouter();
const outlet = getOutlet();
</script>
