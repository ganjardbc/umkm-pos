<template>
  <div class="w-full space-y-4">
    <div v-if="canManage" class="flex justify-end gap-2">
      <Button
        label="Kategori"
        icon="pi pi-tags"
        severity="secondary"
        variant="outlined"
        size="small"
        @click="router.push({ name: `${PREFIX_ROUTE_NAME}-categories` })"
      />
      <Button
        label="Kelola Wallet"
        icon="pi pi-cog"
        severity="secondary"
        variant="outlined"
        size="small"
        @click="router.push({ name: `${PREFIX_ROUTE_NAME}-manage` })"
      />
    </div>

    <UiLoading v-if="loading" message="Memuat saldo..." />

    <UiEmptyState
      v-else-if="!wallets.length"
      icon="pi pi-wallet"
      title="Belum ada wallet"
      description="Outlet ini belum punya laci atau rekening yang bisa kamu lihat."
    />

    <template v-else>
      <UiCard>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="min-w-0">
            <div class="text-xs text-gray-500 dark:text-gray-400">Total saldo</div>
            <div class="text-2xl font-extrabold tabular-nums" :class="amountClass(total)">{{ formatCash(total) }}</div>
          </div>
          <div v-if="canCreate" class="grid grid-cols-2 gap-2 shrink-0">
            <Button label="Catat" icon="pi pi-plus" @click="openDialog('out')" />
            <Button
              label="Pindah"
              icon="pi pi-arrow-right-arrow-left"
              severity="secondary"
              variant="outlined"
              :disabled="wallets.length < 2"
              @click="openDialog('transfer')"
            />
          </div>
        </div>
      </UiCard>

      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UiCard
          v-for="wallet in wallets"
          :key="wallet.id"
          interactive
          role="button"
          tabindex="0"
          @click="openWallet(wallet.id)"
          @keydown.enter="openWallet(wallet.id)"
        >
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-primary-50 text-primary dark:bg-dark dark:text-primary-400">
              <i :class="WALLET_ICONS[wallet.type]" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">{{ wallet.name }}</div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ wallet.outlet_name || 'Semua outlet' }}
              </div>
            </div>
            <i class="pi pi-chevron-right text-xs! text-gray-400" />
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-lg font-extrabold tabular-nums truncate" :class="amountClass(wallet.balance)">
              {{ formatCash(wallet.balance) }}
            </span>
            <Tag v-if="wallet.balance < 0" value="Minus" severity="danger" />
          </div>
        </UiCard>
      </div>
    </template>

    <MovementDialog v-model:visible="showDialog" :wallets="wallets" :initial-mode="dialogMode" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getWalletBalances, type Wallet } from '@/modules/wallet/services/api.ts';
import { WALLET_ICONS } from '@/modules/wallet/services/categories.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/wallet/services/constants.ts';
import { CREATE, MANAGE } from '@/modules/wallet/services/rbac.ts';
import MovementDialog from '@/modules/wallet/components/MovementDialog.vue';

const router = useRouter();
const outlet = getOutlet();
const canCreate = isHasPermission(CREATE);
const canManage = isHasPermission(MANAGE);

const loading = ref(true);
const wallets = ref<Wallet[]>([]);
const total = computed(() => Math.round(wallets.value.reduce((sum, w) => sum + w.balance, 0) * 100) / 100);
const amountClass = (value: number) => (value < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50');

const showDialog = ref(false);
const dialogMode = ref<'out' | 'transfer'>('out');
const openDialog = (mode: 'out' | 'transfer') => {
  dialogMode.value = mode;
  showDialog.value = true;
};
const openWallet = (id: string) => router.push({ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id } });

const load = async () => {
  try {
    wallets.value = await getWalletBalances(outlet.id);
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Saldo gagal dimuat' });
  } finally {
    loading.value = false;
  }
};

onMounted(load);
</script>
