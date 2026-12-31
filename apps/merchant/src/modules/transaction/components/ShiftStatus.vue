<template>
  <Message
    v-if="loadedOutletId && cashSessionRequired && !isOpen"
    severity="warn"
    icon="pi pi-info-circle"
  >
    <b>Kasir belum dibuka.</b><br>
    <span class="text-sm">
      Silakan buka kasir untuk membuat transaksi.
    </span>
  </Message>
</template>

<script setup lang="ts">
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';

const { loadedOutletId, cashSessionRequired, isOpen } = useCashSession();
</script>
