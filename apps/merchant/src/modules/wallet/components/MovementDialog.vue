<template>
  <Dialog v-model:visible="visible" modal class="w-full max-w-md" header="Catat Uang" :closable="!submitting">
    <div class="space-y-4">
      <SelectButton
        v-model="mode"
        :options="MODES"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :disabled="submitting"
        aria-label="Jenis catatan"
      />
      <UiFormGroup
        :label="mode === 'transfer' ? 'Dari' : 'Wallet'"
        variant="vertical"
        :error="submitted && !sourceId ? 'Pilih wallet-nya.' : undefined"
      >
        <Select v-model="sourceId" :options="wallets" option-label="name" option-value="id" fluid :disabled="submitting" />
      </UiFormGroup>
      <UiFormGroup
        v-if="mode === 'transfer'"
        label="Ke"
        variant="vertical"
        :error="submitted && !targetId ? 'Pilih wallet tujuannya.' : undefined"
      >
        <Select
          v-model="targetId"
          :options="targets"
          option-label="name"
          option-value="id"
          fluid
          :disabled="submitting"
          placeholder="Pilih tujuan"
        />
      </UiFormGroup>
      <UiFormGroup
        v-else
        label="Kategori"
        variant="vertical"
        :error="submitted && !category ? 'Pilih kategorinya.' : undefined"
      >
        <Select
          v-model="category"
          :options="options"
          option-label="label"
          option-value="value"
          fluid
          :disabled="submitting"
          placeholder="Pilih kategori"
        />
        <small v-if="categoryHint(category, custom)" class="text-xs text-gray-400">{{ categoryHint(category, custom) }}</small>
      </UiFormGroup>
      <UiFormGroup
        label="Nominal"
        variant="vertical"
        :error="submitted && !amount ? 'Nominal wajib diisi.' : undefined"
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
        />
      </UiFormGroup>
      <UiFormGroup v-if="canBackdate" label="Tanggal" variant="vertical">
        <DatePicker v-model="date" :max-date="new Date()" date-format="dd M yy" :show-on-focus="false" :manual-input="false" show-icon fluid :disabled="submitting" />
      </UiFormGroup>
      <UiFormGroup label="Catatan" variant="vertical" is-optional>
        <Textarea v-model="note" rows="2" maxlength="255" fluid :disabled="submitting" placeholder="Contoh: bayar listrik bulan ini" />
      </UiFormGroup>
      <Message v-if="goesNegative" severity="warn" size="small">
        Saldo {{ source?.name }} akan minus. Catatan tetap bisa disimpan.
      </Message>
    </div>

    <template #footer>
      <div class="flex w-full justify-end gap-4">
        <Button
          label="Batal"
          severity="secondary"
          size="medium"
          class="w-full md:w-[128px]"
          :disabled="submitting"
          @click="visible = false"
        />
        <Button label="Simpan" size="medium" class="w-full md:w-[128px]" :loading="submitting" @click="onSubmit" />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { uuid } from '@/modules/cashier/helpers/cart.ts';
import { createMovement, getEntryCategories, type EntryCategory, type Wallet } from '@/modules/wallet/services/api.ts';
import { CATEGORIES, categoryHint, categoryOptions, categoryPayload } from '@/modules/wallet/services/categories.ts';

type Mode = 'in' | 'out' | 'transfer';

const MODES = [
  { label: 'Pemasukan', value: 'in' },
  { label: 'Pengeluaran', value: 'out' },
  { label: 'Pindah Dana', value: 'transfer' },
];

const props = defineProps<{ wallets: Wallet[]; walletId?: string; initialMode?: Mode }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const mode = ref<Mode>('out');
const sourceId = ref('');
const targetId = ref<string | null>(null);
const category = ref<string | null>(null);
const amount = ref<number | null>(null);
const date = ref(new Date());
const note = ref('');
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });
let clientRef = '';

const custom = ref<EntryCategory[]>([]);
const options = computed(() =>
  mode.value === 'transfer' ? [] : categoryOptions(CATEGORIES[mode.value], custom.value, mode.value),
);

const source = computed(() => props.wallets.find((w) => w.id === sourceId.value));
const target = computed(() => props.wallets.find((w) => w.id === targetId.value));
const targets = computed(() => props.wallets.filter((w) => w.id !== sourceId.value));
// The API refuses to backdate a cash drawer.
const canBackdate = computed(
  () => source.value?.type !== 'cash' && (mode.value !== 'transfer' || target.value?.type !== 'cash'),
);
const goesNegative = computed(
  () => mode.value !== 'in' && Boolean(source.value && amount.value && amount.value > source.value.balance),
);
const isComplete = computed(
  () => Boolean(sourceId.value && amount.value) && Boolean(mode.value === 'transfer' ? targetId.value : category.value),
);

// Reset only when opening, so a failed submit keeps the inputs.
watch(visible, async (v) => {
  if (!v) return;
  mode.value = props.initialMode ?? 'out';
  sourceId.value = props.walletId ?? props.wallets[0]?.id ?? '';
  targetId.value = null;
  category.value = null;
  amount.value = null;
  date.value = new Date();
  note.value = '';
  submitted.value = false;
  try {
    custom.value = await getEntryCategories();
  } catch (error) {
    fail(error, 'Kategori sendiri gagal dimuat');
  }
});
// A category of the other direction would be rejected.
watch(mode, () => { category.value = null; });
watch(sourceId, () => { if (targetId.value === sourceId.value) targetId.value = null; });
// Retrying the same entry keeps its ref (recorded once); changing it is a new entry.
watch([visible, mode, sourceId, targetId, category, amount, date, note], () => { clientRef = uuid(); });

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!isComplete.value) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  const transfer = mode.value === 'transfer';
  // Today means "now"; an earlier day is sent as its noon.
  const earlier = canBackdate.value && !dayjs(date.value).isSame(new Date(), 'day');
  try {
    const result = await createMovement(sourceId.value, {
      direction: mode.value === 'in' ? 'in' : 'out',
      ...(transfer ? { category: 'pindah_dana' } : categoryPayload(category.value!, custom.value)),
      amount: amount.value!,
      to_wallet_id: transfer ? targetId.value! : undefined,
      note: note.value.trim() || undefined,
      occurred_at: earlier ? dayjs(date.value).hour(12).minute(0).second(0).toISOString() : undefined,
      client_ref: clientRef,
    });
    showToast({
      type: result.negative ? 'warn' : 'success',
      title: result.negative ? 'Tersimpan, saldo minus' : 'Sukses',
      message: 'Catatan uang tersimpan',
    });
    visible.value = false;
    emit('saved');
  } catch (error) {
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
