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
          Shift Berhasil Ditutup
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

    <div v-else class="space-y-3">
      <Message v-if="mode === 'close' && unpaidCount" severity="warn" size="small">
        Ada {{ unpaidCount }} pesanan belum dibayar. Anda tetap bisa menutup kasir.
      </Message>
      <UiFormGroup :label="mode === 'open' ? 'Kas Awal' : 'Kas Akhir'" variant="vertical">
        <InputNumber
          v-model="amount"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          fluid
          :disabled="submitting"
          placeholder="Masukkan nominal (boleh 0)"
        />
        <small v-if="mode === 'open' && suggestedOpening !== null && suggestedOpening !== undefined" class="text-gray-500 dark:text-gray-400">
          Terisi dari kas akhir terakhir ({{ formatCash(suggestedOpening) }}).
          <template v-if="amount !== null && amount !== suggestedOpening">
            Selisih {{ formatCash(amount - suggestedOpening) }}.
          </template>
        </small>
      </UiFormGroup>
      <div v-if="mode === 'close'" class="space-y-2">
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
      <Message v-if="errorMessage" severity="error" size="small">
        {{ errorMessage }}
      </Message>
    </div>

    <template #footer>
      <template v-if="summary">
        <Button
          label="Bagikan"
          icon="pi pi-share-alt"
          severity="secondary"
          variant="outlined"
          @click="shareSummary"
        />
        <Button label="Selesai" @click="visible = false" />
      </template>
      <template v-else>
        <Button
          label="Batal"
          severity="secondary"
          variant="outlined"
          :disabled="submitting"
          @click="visible = false"
        />
        <Button
          :label="mode === 'open' ? 'Buka Kasir' : 'Tutup Kasir'"
          :loading="submitting"
          :disabled="submitting || amount === null"
          @click="onSubmit"
        />
      </template>
    </template>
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
} from '@/modules/shift/helpers/summary.ts';
import { getOutlet } from '@/helpers/auth.ts';
import { showToast } from '@umkm-pos/ui/helpers/toast';

const props = defineProps<{
  mode: 'open' | 'close';
  // Calls the API; resolves with the response data. Rejects => error shown, dialog stays open.
  submit: (amount: number) => Promise<any>;
  // Open mode: last closing cash of the outlet, prefilled into the input.
  suggestedOpening?: number | null;
  // Close mode: unpaid orders found at the outlet; warns but never blocks.
  unpaidCount?: number | null;
}>();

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
const errorMessage = ref('');
const summary = ref<any>(null);

watch(visible, (v) => {
  if (v) {
    amount.value = props.mode === 'open' ? (props.suggestedOpening ?? null) : null;
    errorMessage.value = '';
    summary.value = null;
    counts.value = {};
    showCounter.value = false;
  }
});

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
  if (amount.value === null || submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
  try {
    const result = await props.submit(amount.value);
    if (props.mode === 'close') summary.value = result;
    else visible.value = false;
  } catch (error) {
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
