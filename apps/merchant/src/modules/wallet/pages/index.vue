<template>
  <div class="w-full space-y-6">
    <UiLoading v-if="loading" message="Memuat saldo..." />

    <template v-else>
      <!-- Total across every wallet -->
      <section
        v-if="wallets.length"
        class="rounded-2xl bg-primary dark:bg-primary-900 border border-transparent dark:border-primary-800 p-4 sm:px-5 text-white shadow-sm"
      >
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="min-w-0">
            <div class="text-sm font-semibold text-white/90 dark:text-primary-200">Total saldo</div>
            <div class="text-2xl font-extrabold tracking-tight tabular-nums break-words">
              {{ formatCash(total) }}
            </div>
          </div>
          <div v-if="canCreate" class="grid grid-cols-2 gap-2 shrink-0">
            <!-- Only the colours are overridden, to read on the primary panel -->
            <Button
              label="Catat"
              icon="pi pi-plus"
              class="bg-white! border-white! text-primary-700! hover:bg-primary-50!"
              @click="openDialog('out')"
            />
            <Button
              label="Pindah"
              icon="pi pi-arrow-right-arrow-left"
              class="bg-white/15! border-transparent! text-white! hover:bg-white/25!"
              :disabled="wallets.length < 2"
              @click="openDialog('transfer')"
            />
          </div>
        </div>
      </section>

      <section class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-bold text-gray-900 dark:text-gray-50">Laci &amp; rekening</h2>
          <div class="flex flex-wrap gap-1">
            <Button
              v-for="link in links"
              :key="link.label"
              :label="link.label"
              :icon="link.icon"
              severity="secondary"
              variant="text"
              size="small"
              @click="router.push({ name: link.name })"
            />
          </div>
        </div>

        <UiEmptyState
          v-if="!wallets.length"
          icon="pi pi-wallet"
          title="Belum ada wallet"
          description="Outlet ini belum punya laci atau rekening yang bisa kamu lihat."
        />

        <!-- auto-fit: a few wallets still fill the row -->
        <ul v-else class="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(17rem,100%),1fr))]">
          <li
            v-for="wallet in wallets"
            :key="wallet.id"
            class="flex flex-col rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dark-secondary overflow-hidden"
          >
            <button
              type="button"
              class="flex-1 p-4 text-left cursor-pointer hover:bg-gray-50 dark:hover:bg-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--primary-color)"
              :aria-label="`Riwayat ${wallet.name}, saldo ${formatCash(wallet.balance)}`"
              @click="openWallet(wallet.id)"
            >
              <span class="flex items-center gap-3">
                <span class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200">
                  <i :class="WALLET_ICONS[wallet.type]" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-bold text-gray-900 dark:text-gray-50 truncate">{{ wallet.name }}</span>
                  <span class="block text-xs text-gray-500 dark:text-gray-400 truncate">
                    {{ typeLabel(wallet.type) }} · {{ wallet.outlet_name || 'Semua outlet' }}
                  </span>
                </span>
                <span class="shrink-0 text-right">
                  <span class="block text-lg font-extrabold tabular-nums" :class="amountClass(wallet.balance)">
                    {{ formatCash(wallet.balance) }}
                  </span>
                  <Tag v-if="wallet.balance < 0" value="Minus" severity="danger" />
                </span>
              </span>
            </button>

            <div class="flex items-center justify-end gap-1 border-t border-gray-100 dark:border-gray-800 px-2 py-1.5">
              <Button
                label="Riwayat"
                icon="pi pi-history"
                severity="secondary"
                variant="text"
                size="small"
                @click="openWallet(wallet.id)"
              />
              <Button
                v-if="canCreate"
                label="Catat"
                icon="pi pi-plus"
                variant="text"
                size="small"
                :aria-label="`Catat uang di ${wallet.name}`"
                @click="openDialog('out', wallet.id)"
              />
            </div>
          </li>
        </ul>
      </section>
    </template>

    <MovementDialog
      v-model:visible="showDialog"
      :wallets="wallets"
      :wallet-id="dialogWallet"
      :initial-mode="dialogMode"
      @saved="load"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getWalletBalances, type Wallet } from '@/modules/wallet/services/api.ts';
import { WALLET_ICONS, WALLET_TYPES } from '@/modules/wallet/services/categories.ts';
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

const typeLabel = (type: Wallet['type']) => WALLET_TYPES.find((t) => t.value === type)?.label;

const links = [
  { label: 'Arus Kas', icon: 'pi pi-arrow-right-arrow-left', name: `${PREFIX_ROUTE_NAME}-cash-flow`, show: true },
  { label: 'Kategori', icon: 'pi pi-tags', name: `${PREFIX_ROUTE_NAME}-categories`, show: canManage },
  { label: 'Kelola Wallet', icon: 'pi pi-cog', name: `${PREFIX_ROUTE_NAME}-manage`, show: canManage },
].filter((link) => link.show);

const showDialog = ref(false);
const dialogMode = ref<'out' | 'transfer'>('out');
const dialogWallet = ref<string>();
const openDialog = (mode: 'out' | 'transfer', walletId?: string) => {
  dialogWallet.value = walletId;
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
