<template>
  <UiFormGroup label="Dibayar dari" variant="vertical" :error="error">
    <Select
      v-model="walletId"
      :options="wallets"
      option-label="name"
      option-value="id"
      fluid
      :disabled="disabled"
      placeholder="Pilih laci atau rekening"
      aria-label="Dibayar dari"
    />
  </UiFormGroup>
  <!-- The API refuses to backdate a cash drawer. -->
  <UiFormGroup v-if="wallet && wallet.type !== 'cash'" label="Tanggal bayar" variant="vertical">
    <DatePicker
      v-model="date"
      :max-date="new Date()"
      date-format="dd M yy"
      :show-on-focus="false"
      :manual-input="false"
      show-icon
      fluid
      :disabled="disabled"
    />
  </UiFormGroup>
  <Message v-if="wallet && amount > wallet.balance" severity="warn" size="small">
    Saldo {{ wallet.name }} akan minus. Pembayaran tetap bisa disimpan.
  </Message>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import type { Wallet } from '@/modules/wallet/services/api.ts';

const props = defineProps<{ wallets: Wallet[]; amount: number; disabled?: boolean; error?: string }>();
const walletId = defineModel<string | null>('walletId', { required: true });
const date = defineModel<Date>('date', { required: true });

const wallet = computed(() => props.wallets.find((w) => w.id === walletId.value));
</script>
