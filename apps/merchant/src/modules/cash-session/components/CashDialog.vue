<template>
  <Dialog
    v-model:visible="visible"
    modal
    class="w-full max-w-md"
    :header="header"
    :closable="!submitting"
  >
    <div v-if="summary" class="space-y-4">
      <!-- Hero -->
      <div class="flex flex-col items-center text-center gap-1.5 pt-1">
        <div
          class="w-14 h-14 rounded-full flex items-center justify-center mb-1"
          :class="diffBannerClass"
        >
          <i
            class="text-2xl!"
            :class="isExactCash ? 'pi pi-check' : 'pi pi-exclamation-triangle'"
          />
        </div>
        <div class="text-lg font-extrabold text-gray-900 dark:text-gray-50">
          Kasir Berhasil Ditutup
        </div>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{
            isExactCash
              ? 'Kas akhir di laci cocok dengan catatan sistem.'
              : 'Terdapat selisih antara kas akhir dan catatan sistem.'
          }}
        </p>
      </div>

      <!-- Difference Banner first (Pas / Lebih / Kurang) -->
      <div
        class="rounded-xl px-4 py-3 flex items-center justify-between gap-2"
        :class="diffBannerClass"
      >
        <span class="text-sm font-bold">{{ diffTitle }}</span>
        <span class="text-lg font-extrabold">{{ diffValueText }}</span>
      </div>

      <!-- 2-Column Equal Comparison: Kas Seharusnya & Kas Akhir -->
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-xl border border-gray-200 dark:border-gray-700 p-3 space-y-1">
          <div class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas Seharusnya</div>
          <div class="text-base font-extrabold text-gray-900 dark:text-gray-50 truncate">
            {{ formatCash(summary.expected_cash) }}
          </div>
        </div>
        <div class="rounded-xl border border-gray-200 dark:border-gray-700 p-3 space-y-1">
          <div class="text-xs font-medium text-gray-500 dark:text-gray-400">Kas Akhir</div>
          <div class="text-base font-extrabold text-gray-900 dark:text-gray-50 truncate">
            {{ formatCash(summary.closing_cash) }}
          </div>
        </div>
      </div>

      <!-- Cashflow Breakdown -->
      <div class="space-y-2">
        <div class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Rincian Arus Kas
        </div>
        <div class="rounded-xl border border-gray-200 dark:border-gray-700 p-3.5 space-y-2 text-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Awal</span>
            <span class="font-semibold text-gray-900 dark:text-gray-50">{{ formatCash(summary.opening_cash) }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Penjualan Tunai</span>
            <span class="font-semibold text-gray-900 dark:text-gray-50">{{ formatCash(cashSales) }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Masuk</span>
            <span
              class="font-semibold"
              :class="totalIn > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-gray-50'"
            >
              {{ totalIn > 0 ? `+${formatCash(totalIn)}` : formatCash(0) }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-gray-500 dark:text-gray-400">Kas Keluar</span>
            <span
              class="font-semibold"
              :class="totalOut > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-50'"
            >
              {{ totalOut > 0 ? `−${formatCash(totalOut)}` : formatCash(0) }}
            </span>
          </div>
          <div class="border-b border-dashed border-gray-300 dark:border-gray-600 my-1" />
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-gray-900 dark:text-gray-50">Kas Seharusnya</span>
            <span class="font-bold text-gray-900 dark:text-gray-50">{{ formatCash(summary.expected_cash) }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-gray-900 dark:text-gray-50">Kas Akhir</span>
            <span class="font-bold text-gray-900 dark:text-gray-50">{{ formatCash(summary.closing_cash) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="mode === 'open'" class="space-y-4">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Hitung uang di {{ `laci ${displayOutletName}`.trim() }}, lalu isi jumlahnya untuk mulai berjualan.
      </p>

      <Message v-if="previousUncounted" severity="warn" size="small">
        Sesi sebelumnya belum dihitung. Hitung uang di laci dengan teliti.
      </Message>

      <UiFormGroup
        label="Kas awal di laci"
        variant="vertical"
        :error="submitted && amount === null ? 'Kas awal wajib diisi. Isi 0 kalau laci kosong.' : undefined"
      >
        <InputNumber
          v-model="amount"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          :max-fraction-digits="0"
          fluid
          autofocus
          :disabled="submitting"
          placeholder="Rp 0"
          aria-label="Kas awal di laci"
        />
      </UiFormGroup>

      <div class="flex flex-wrap gap-2">
        <button
          v-if="suggestedRounded > 0"
          type="button"
          :disabled="submitting"
          class="px-3 py-1.5 rounded-full border text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          :class="
            amount === suggestedRounded
              ? 'border-primary bg-primary-50 text-primary font-bold dark:bg-primary-900 dark:text-primary-200 dark:border-primary-400'
              : 'border-gray-300 bg-gray-50 text-gray-900 font-semibold hover:bg-gray-100 dark:border-white/15 dark:bg-dark dark:text-gray-100 dark:hover:bg-white/5'
          "
          @click="amount = suggestedRounded"
        >
          Saldo Laci ({{ formatCash(suggestedRounded) }})
        </button>
        <button
          v-for="preset in OPENING_PRESETS"
          :key="preset.value"
          type="button"
          :disabled="submitting"
          class="px-3 py-1.5 rounded-full border text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          :class="
            amount === preset.value
              ? 'border-primary bg-primary-50 text-primary font-bold dark:bg-primary-900 dark:text-primary-200 dark:border-primary-400'
              : 'border-gray-200 bg-white text-gray-600 font-semibold hover:bg-gray-50 dark:border-white/10 dark:bg-dark-secondary dark:text-gray-300 dark:hover:bg-white/5'
          "
          @click="amount = preset.value"
        >
          {{ preset.label }}
        </button>
      </div>

      <div
        v-if="suggestedRounded > 0 && diffFromSuggested !== 0"
        class="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-2.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-300"
      >
        <i class="pi pi-info-circle text-xs! shrink-0" />
        <span>
          Selisih dari saldo laci tercatat:
          {{ diffFromSuggested > 0 ? `+${formatCash(diffFromSuggested)}` : `−${formatCash(Math.abs(diffFromSuggested))}` }}
        </span>
      </div>
    </div>

    <div v-else class="space-y-4">
      <Message v-if="unpaidCount" severity="warn" size="small">
        Ada {{ unpaidCount }} pesanan belum dibayar. Anda tetap bisa menutup kasir.
      </Message>
      <UiFormGroup
        label="Kas akhir di laci"
        variant="vertical"
        :error="submitted && amount === null ? 'Kas akhir wajib diisi. Isi 0 kalau laci kosong.' : undefined"
      >
        <InputNumber
          v-model="amount"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          fluid
          :disabled="submitting"
          placeholder="Rp 0"
          aria-label="Kas akhir di laci"
        />
        <small v-if="!submitted || amount !== null" class="text-xs text-gray-400">
          Hitung semua uang di laci. Isi 0 kalau kosong.
        </small>
      </UiFormGroup>
      <div class="space-y-2">
        <Button
          :label="showCounter ? 'Sembunyikan hitung pecahan' : 'Hitung pecahan uang'"
          icon="pi pi-calculator"
          severity="secondary"
          variant="text"
          size="small"
          @click="showCounter = !showCounter"
        />
        <div v-if="showCounter" class="grid grid-cols-2 gap-2">
          <div v-for="d in DENOMINATIONS" :key="d" class="flex items-center gap-2 text-sm">
            <span class="w-24 text-gray-600 dark:text-gray-400">{{ formatCash(d) }}</span>
            <InputNumber
              v-model="counts[d]"
              :min="0"
              :disabled="submitting"
              input-class="w-16!"
              @update:model-value="applyCounts"
            />
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div v-if="summary" class="flex w-full flex-wrap justify-end gap-4">
        <Button
          v-if="canMoveMoney"
          label="Setor / Ambil Uang"
          icon="pi pi-wallet"
          severity="secondary"
          size="medium"
          class="w-full"
          @click="showMoveMoney = true"
        />
        <Button
          label="Bagikan"
          icon="pi pi-share-alt"
          severity="secondary"
          size="medium"
          class="flex-1 md:w-[128px] md:flex-none"
          @click="shareSummary"
        />
        <Button label="Selesai" size="medium" class="flex-1 md:w-[128px] md:flex-none" @click="visible = false" />
      </div>
      <div v-else class="flex w-full justify-end gap-4">
        <Button
          label="Batal"
          severity="secondary"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="submitting"
          @click="visible = false"
        />
        <Button :label="mode === 'open' ? 'Buka Kasir' : 'Tutup Kasir'" size="medium" class="w-full md:w-[128px]" :loading="submitting" @click="onSubmit" />
      </div>
    </template>

    <!-- Inside this dialog: the screen behind may be replaced once the summary closes. -->
    <CashEntryDialog
      v-if="summary"
      v-model:visible="showMoveMoney"
      :outlet-id="summary.outlet_id"
      initial-type="out"
      :submit="(data) => addWalletEntry(summary.wallet.id, data)"
      @saved="onMoneyMoved"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import {
  calcCashSales,
  closeSummary,
  differenceDisplay,
  differenceLabel,
  differenceSeverity,
  formatCash,
} from '@/modules/cash-session/helpers/summary.ts';
import { getOutlet, isHasPermission } from '@/helpers/auth.ts';
import CashEntryDialog from '@/modules/cash-session/components/CashEntryDialog.vue';
import { addWalletEntry } from '@/modules/cash-session/services/api.ts';
import { UPDATE } from '@/modules/cash-session/services/rbac.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';

const props = defineProps<{
  mode: 'open' | 'close';
  // Calls the API; resolves with the response data. Rejects => error shown, dialog stays open.
  submit: (amount: number) => Promise<any>;
  // Open mode: recorded drawer balance, prefilled into the input.
  suggestedOpening?: number | null;
  // Open mode: optional outlet name override for the hero pill.
  outletName?: string;
  // Close mode: unpaid orders found at the outlet; warns but never blocks.
  unpaidCount?: number | null;
  // Open mode: the last session was closed by the system without counting.
  previousUncounted?: boolean;
}>();

const OPENING_PRESETS = [
  { label: 'Rp0', value: 0 },
  { label: 'Rp100rb', value: 100000 },
  { label: 'Rp200rb', value: 200000 },
  { label: 'Rp500rb', value: 500000 },
];

// Pecahan rupiah (kertas dan logam) for the cash counter.
const DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
const showCounter = ref(false);
const counts = ref<Record<number, number | null>>({});
// Counting fills the Kas Akhir input; the input stays editable.
const applyCounts = () => {
  amount.value = DENOMINATIONS.reduce((sum, d) => sum + d * (counts.value[d] || 0), 0);
};

const visible = defineModel<boolean>('visible', { default: false });

const amount = ref<number | null>(null);
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });
const summary = ref<any>(null);
const showMoveMoney = ref(false);
const canMoveMoney = computed(() => isHasPermission(UPDATE));
const onMoneyMoved = () => showToast({ type: 'success', title: 'Sukses', message: 'Uang laci dicatat' });

watch(visible, (v) => {
  if (v) {
    amount.value = props.mode === 'open'
      ? (props.suggestedOpening !== null && props.suggestedOpening !== undefined
        ? Math.round(props.suggestedOpening)
        : null)
      : null;
    submitted.value = false;
    summary.value = null;
    counts.value = {};
    showCounter.value = false;
    showMoveMoney.value = false;
  }
});

const displayOutletName = computed(() => props.outletName || getOutlet()?.name || '');
const suggestedRounded = computed(() =>
  props.suggestedOpening && props.suggestedOpening > 0 ? Math.round(props.suggestedOpening) : 0,
);
const diffFromSuggested = computed(() =>
  suggestedRounded.value > 0 && amount.value !== null ? amount.value - suggestedRounded.value : 0,
);

const header = computed(() => {
  if (summary.value) return 'Ringkasan Tutup Kasir';
  return props.mode === 'open' ? 'Buka Kasir' : 'Tutup Kasir';
});

const totalIn = computed(() => Number(summary.value?.total_cash_in ?? 0));
const totalOut = computed(() => Number(summary.value?.total_cash_out ?? 0));
const cashSales = computed(() => (summary.value ? calcCashSales(summary.value) : null));
const isExactCash = computed(() => Number(summary.value?.cash_difference ?? 0) === 0);
const diffTitle = computed(() => differenceLabel(summary.value?.cash_difference));
const diffValueText = computed(() => differenceDisplay(summary.value?.cash_difference));

const diffBannerClass = computed(() => {
  const severity = differenceSeverity(summary.value?.cash_difference);
  if (severity === 'success') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
  if (severity === 'warn') {
    return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300';
  }
  if (severity === 'danger') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300';
  }
  return 'bg-gray-100 text-gray-700 dark:bg-dark dark:text-gray-300';
});

const shareSummary = async () => {
  if (!summary.value) return;
  const rows = closeSummary(summary.value);
  const text = [
    `Laporan Tutup Kasir${getOutlet()?.name ? ` - ${getOutlet().name}` : ''}`,
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');
  try {
    if (navigator.share) await navigator.share({ title: 'Laporan Tutup Kasir', text });
    else {
      await navigator.clipboard.writeText(text);
      showToast({ type: 'success', title: 'Sukses', message: 'Ringkasan disalin' });
    }
  } catch {
    // user cancelled the share sheet
  }
};

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (amount.value === null) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    const result = await props.submit(amount.value);
    if (props.mode === 'close') summary.value = result;
    else visible.value = false;
  } catch (error) {
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
