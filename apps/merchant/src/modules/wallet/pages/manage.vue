<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="flex-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
        Kelola Wallet
      </h1>
      <Button label="Tambah" icon="pi pi-plus" size="small" @click="openForm(null)" />
    </div>

    <UiLoading v-if="loading" message="Memuat wallet..." />

    <template v-else>
      <UiCard>
        <ul class="divide-y divide-gray-100 dark:divide-gray-700">
          <li v-for="wallet in wallets" :key="wallet.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <i :class="WALLET_ICONS[wallet.type]" class="text-primary dark:text-primary-400" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 min-w-0">
                <RouterLink
                  :to="{ name: `${PREFIX_ROUTE_NAME}-detail`, params: { id: wallet.id } }"
                  title="Lihat riwayat"
                  class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate hover:underline"
                >
                  {{ wallet.name }}
                </RouterLink>
                <Tag v-if="!wallet.is_active" value="Nonaktif" severity="secondary" />
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ wallet.outlet_name || 'Semua outlet' }} · {{ formatCash(wallet.balance) }}
              </div>
            </div>
            <Button
              icon="pi pi-pencil"
              severity="secondary"
              variant="text"
              size="small"
              :aria-label="`Ubah ${wallet.name}`"
              @click="openForm(wallet)"
            />
            <Button
              :icon="wallet.is_active ? 'pi pi-ban' : 'pi pi-check-circle'"
              :severity="wallet.is_active ? 'danger' : 'success'"
              variant="text"
              size="small"
              :aria-label="`${wallet.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${wallet.name}`"
              @click="toggle(wallet)"
            />
          </li>
        </ul>
      </UiCard>

      <UiCard>
        <template #header>
          <div>
            <h2 class="text-base font-semibold">Uang penjualan masuk ke</h2>
            <p class="text-xs text-gray-400">Hanya berlaku untuk penjualan berikutnya di outlet ini.</p>
          </div>
        </template>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UiFormGroup v-for="row in destinations" :key="row.payment_method" :label="getPaymentMethodLabel(row.payment_method)" variant="vertical">
            <Select
              v-model="row.wallet_id"
              :options="optionsFor(row.payment_method)"
              option-label="name"
              option-value="id"
              fluid
              :disabled="saving"
              :aria-label="getPaymentMethodLabel(row.payment_method)"
            />
          </UiFormGroup>
        </div>
        <div class="flex justify-end">
          <Button label="Simpan" size="medium" class="w-full md:w-[128px]" :loading="saving" @click="saveDestinations" />
        </div>
      </UiCard>
    </template>

    <WalletFormDialog
      v-model:visible="showForm"
      :wallet="editing"
      :outlet-id="outlet.id"
      @saved="load"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { getOutlet } from '@/helpers/auth.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import { getPaymentMethodLabel } from '@/modules/transaction/helpers/order.ts';
import {
  getPaymentDestinations,
  getWalletBalances,
  setPaymentDestinations,
  updateWallet,
  type PaymentDestination,
  type Wallet,
} from '@/modules/wallet/services/api.ts';
import { getWallets } from '@/modules/cash-session/services/api.ts';
import { WALLET_ICONS } from '@/modules/wallet/services/categories.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/wallet/services/constants.ts';
import WalletFormDialog from '@/modules/wallet/components/WalletFormDialog.vue';

const router = useRouter();
const outlet = getOutlet();

const loading = ref(true);
const saving = ref(false);
const wallets = ref<Wallet[]>([]);
// Names of every usable wallet: a manager may keep a shared one they cannot read the balance of.
const usable = ref<{ id: string; name: string; type: string }[]>([]);
const destinations = ref<PaymentDestination[]>([]);
const optionsFor = (method: string) => usable.value.filter((w) => (w.type === 'cash') === (method === 'cash'));

const showForm = ref(false);
const editing = ref<Wallet | null>(null);
const openForm = (wallet: Wallet | null) => {
  editing.value = wallet;
  showForm.value = true;
};

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

const load = async () => {
  try {
    const [balances, names, mapped] = await Promise.all([
      getWalletBalances(outlet.id, true),
      getWallets(outlet.id),
      getPaymentDestinations(outlet.id),
    ]);
    wallets.value = balances;
    usable.value = names?.data?.data || [];
    destinations.value = mapped;
  } catch (error) {
    fail(error, 'Wallet gagal dimuat');
  } finally {
    loading.value = false;
  }
};

const setActive = async (wallet: Wallet, is_active: boolean) => {
  try {
    await updateWallet(wallet.id, { is_active });
    showToast({ type: 'success', title: 'Sukses', message: is_active ? 'Wallet diaktifkan' : 'Wallet dinonaktifkan' });
    await load();
  } catch (error) {
    fail(error, 'Wallet gagal diubah');
  }
};

const toggle = (wallet: Wallet) => {
  if (!wallet.is_active) return setActive(wallet, true);
  showConfirm({
    header: 'Nonaktifkan Wallet',
    message: `Nonaktifkan ${wallet.name}? Riwayatnya tetap tersimpan.`,
    rejectLabel: 'Batal',
    acceptLabel: 'Nonaktifkan',
    type: 'warn',
    accept: () => {
      setActive(wallet, false);
    },
  });
};

const saveDestinations = async () => {
  saving.value = true;
  try {
    await setPaymentDestinations(
      outlet.id,
      destinations.value.map(({ payment_method, wallet_id }) => ({ payment_method, wallet_id })),
    );
    showToast({ type: 'success', title: 'Sukses', message: 'Tujuan pembayaran tersimpan' });
    await load();
  } catch (error) {
    fail(error, 'Tujuan gagal disimpan');
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>
