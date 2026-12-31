<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.back()"
      />
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">
        Kas Laci
      </h1>
    </div>

    <DrawerSelect v-if="!loading" class="w-full sm:w-64" />

    <UiLoading v-if="loading" message="Memuat kas laci..." />

    <UiCard v-else-if="loadError" class="py-10 text-center">
      <div class="flex flex-col items-center gap-3">
        <i class="pi pi-exclamation-circle text-3xl text-red-500" />
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Data kas laci gagal dimuat. Periksa koneksi lalu coba lagi.
        </p>
        <Button label="Coba Lagi" icon="pi pi-refresh" size="small" @click="reload" />
      </div>
    </UiCard>

    <UiCard v-else-if="needsDrawer">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-inbox"
        severity="info"
        title="Pilih laci kasir"
        description="Outlet ini punya lebih dari satu laci. Pilih laci yang dipakai perangkat ini."
      />
    </UiCard>

    <UiCard v-else-if="!session">
      <UiEmptyState
        class="py-8!"
        icon="pi pi-wallet"
        :severity="cashSessionRequired ? 'warn' : 'info'"
        :title="cashSessionRequired ? 'Kasir belum dibuka' : 'Kas laci tidak dihitung'"
        :description="
          cashSessionRequired
            ? 'Buka kasir terlebih dahulu untuk mencatat kas masuk dan kas keluar.'
            : 'Outlet ini tidak mewajibkan buka/tutup kasir.'
        "
      >
        <template v-if="cashSessionRequired" #actions>
          <Button
            label="Buka Halaman Kasir"
            icon="pi pi-clock"
            class="mt-6"
            @click="router.push(PREFIX_ROUTE_PATH)"
          />
        </template>
      </UiEmptyState>
    </UiCard>

    <template v-else>
      <!-- Hitung buta: tanpa izin cash_session.view_expected, kas seharusnya tidak tampil sebelum kasir ditutup. -->
      <UiCard v-if="hasLiveExpected">
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Kas Seharusnya
            </span>
            <Tag value="Pemilik" severity="secondary" class="text-xs!" />
          </div>
          <div class="text-3xl font-extrabold text-gray-900 dark:text-gray-50">
            {{ formatCash(session.expected_cash_live) }}
          </div>
          <div class="text-xs text-gray-500 dark:text-gray-400">
            Kas Awal: {{ formatCash(session.opening_cash) }} · Diperbarui saat halaman dimuat ulang.
          </div>
        </div>
      </UiCard>

      <div
        v-else
        class="flex items-center gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:border-gray-600 dark:bg-dark-secondary dark:text-gray-300"
      >
        <i class="pi pi-eye-slash shrink-0 text-gray-400" />
        <div>
          <span class="font-medium">Kas seharusnya disembunyikan</span>
          <span class="text-gray-400"> · </span>
          <span>Kas Awal {{ formatCash(session.opening_cash) }}</span>
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Hitung uang di laci dulu. Angka sistem muncul setelah kas akhir diisi.
          </p>
        </div>
      </div>

      <!-- Summary cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <UiCard>
          <div class="space-y-1">
            <div class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas Awal</div>
            <div class="text-xl font-bold text-gray-900 dark:text-gray-50">
              {{ formatCash(session.opening_cash) }}
            </div>
            <div class="text-xs text-gray-400">Saat kasir dibuka</div>
          </div>
        </UiCard>

        <UiCard>
          <div class="space-y-1">
            <div class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas Masuk</div>
            <div class="text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {{ formatCash(session.total_cash_in) }}
            </div>
            <div class="text-xs text-gray-400">{{ countOf('in') }} catatan</div>
          </div>
        </UiCard>

        <UiCard>
          <div class="space-y-1">
            <div class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas Keluar</div>
            <div class="text-xl font-bold text-red-600 dark:text-red-400">
              {{ formatCash(session.total_cash_out) }}
            </div>
            <div class="text-xs text-gray-400">{{ countOf('out') }} catatan</div>
          </div>
        </UiCard>
      </div>

      <!-- Cash Entries Log -->
      <CashEntryList :entries="session.cash_entries">
        <template #action>
          <div v-if="canRecordCash" class="flex gap-2">
            <Button
              label="Kas Masuk"
              icon="pi pi-plus"
              size="small"
              severity="success"
              @click="openCashEntry('in')"
            />
            <Button
              label="Kas Keluar"
              icon="pi pi-minus"
              size="small"
              severity="danger"
              @click="openCashEntry('out')"
            />
          </div>
        </template>
      </CashEntryList>

      <CashEntryDialog
        v-model:visible="showCashEntry"
        :initial-type="cashEntryType"
        :submit="(data) => addWalletEntry(session!.wallet.id, data)"
        :outlet-id="outlet.id"
        @saved="refresh"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import { useCashSession } from '@/modules/cash-session/composables/useCashSession.ts';
import { UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { PREFIX_ROUTE_PATH } from '@/modules/cash-session/services/constants.ts';
import { addWalletEntry } from '@/modules/cash-session/services/api.ts';
import { formatCash } from '@/modules/cash-session/helpers/summary.ts';
import DrawerSelect from '@/modules/cash-session/components/DrawerSelect.vue';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import CashEntryList from '@/modules/cash-session/components/CashEntryList.vue';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiEmptyState from '@umkm-pos/ui/components/UiEmptyState.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';

const router = useRouter();
const outlet = getOutlet();

const { session, needsDrawer, cashSessionRequired, loadError, load, refresh } = useCashSession();

const loading = ref(true);
const showCashEntry = ref(false);
const cashEntryType = ref<'in' | 'out'>('in');

const hasLiveExpected = computed(() => session.value?.expected_cash_live != null);
const countOf = (type: string) => (session.value?.cash_entries || []).filter((e: any) => e.type === type).length;
const canRecordCash = computed(() => Boolean(session.value) && isHasPermission(UPDATE));

const openCashEntry = (type: 'in' | 'out') => {
  cashEntryType.value = type;
  showCashEntry.value = true;
};

const reload = async () => {
  loading.value = true;
  await load(outlet?.id);
  loading.value = false;
};

onMounted(reload);
</script>
