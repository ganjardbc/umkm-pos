<template>
  <Dialog
    v-model:visible="visible"
    modal
    class="w-full max-w-md"
    header="Catat Kas"
    :closable="!submitting"
  >
    <div class="space-y-4">
      <UiFormGroup label="Jenis" variant="vertical">
        <SelectButton
          v-model="type"
          :options="typeOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          :disabled="submitting"
        />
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
      <UiFormGroup
        label="Kategori"
        variant="vertical"
        :error="submitted && !category ? 'Pilih kategorinya.' : undefined"
      >
        <Select
          v-model="category"
          :options="codeOptions"
          option-label="label"
          option-value="value"
          fluid
          :disabled="submitting"
          placeholder="Pilih kategori"
        />
        <small v-if="categoryHint(category, custom)" class="text-xs text-gray-400">{{ categoryHint(category, custom) }}</small>
      </UiFormGroup>
      <UiFormGroup
        v-if="category === 'pindah_dana'"
        label="Rekening tujuan"
        variant="vertical"
        :error="submitted && !destinationId ? 'Pilih rekening tujuannya.' : undefined"
      >
        <Select
          v-model="destinationId"
          :options="destinations"
          option-label="name"
          option-value="id"
          fluid
          :disabled="submitting"
          placeholder="Pilih rekening"
        />
      </UiFormGroup>
      <UiFormGroup label="Catatan" variant="vertical" is-optional>
        <Textarea
          v-model="note"
          rows="2"
          maxlength="255"
          fluid
          :disabled="submitting"
          placeholder="Contoh: beli es batu"
        />
      </UiFormGroup>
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
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getWallets } from '@/modules/cash-session/services/api.ts';
import { MANUAL_CATEGORIES } from '@/modules/cash-session/services/categories.ts';
import { uuid } from '@/modules/cashier/helpers/cart.ts';
import { getEntryCategories, type EntryCategory } from '@/modules/wallet/services/api.ts';
import { categoryHint, categoryOptions, categoryPayload } from '@/modules/wallet/services/categories.ts';

type Entry = {
  direction: 'in' | 'out';
  category?: string;
  category_id?: string;
  amount: number;
  note?: string;
  to_wallet_id?: string;
  client_ref: string;
};

const props = defineProps<{
  outletId: string;
  // Preselected type when the dialog opens (default: Kas Masuk).
  initialType?: 'in' | 'out';
  // Calls the API. Rejects => error shown, dialog stays open with inputs kept.
  submit: (data: Entry) => Promise<any>;
}>();

const emit = defineEmits<{ (e: 'saved'): void }>();

const visible = defineModel<boolean>('visible', { default: false });

const typeOptions = [
  { label: 'Kas Masuk', value: 'in' },
  { label: 'Kas Keluar', value: 'out' },
];

const type = ref<'in' | 'out'>('in');
const amount = ref<number | null>(null);
const category = ref<string | null>(null);
const note = ref('');
const destinationId = ref<string | null>(null);
const destinations = ref<{ id: string; name: string; type: string }[]>([]);
const custom = ref<EntryCategory[]>([]);
const codeOptions = computed(() => categoryOptions(MANUAL_CATEGORIES[type.value], custom.value, type.value));
const isComplete = computed(
  () => Boolean(amount.value && category.value) && (category.value !== 'pindah_dana' || Boolean(destinationId.value)),
);
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });
let clientRef = '';

// Reset only when opening, so a failed submit keeps the inputs.
watch(visible, async (v) => {
  if (v) {
    type.value = props.initialType ?? 'in';
    amount.value = null;
    category.value = null;
    note.value = '';
    destinationId.value = null;
    submitted.value = false;
    try {
      custom.value = await getEntryCategories();
    } catch (error) {
      fail(error, 'Kategori sendiri gagal dimuat');
    }
  }
});
// A category of the other direction would be rejected.
watch(type, () => { category.value = null; });
// Retrying the same entry keeps its ref (recorded once); changing it is a new entry.
watch([visible, type, amount, category, note, destinationId], () => { clientRef = uuid(); });

watch(category, async (value) => {
  if (value !== 'pindah_dana') return;
  try {
    const response = await getWallets(props.outletId);
    destinations.value = (response?.data?.data || []).filter((w: any) => w.type !== 'cash');
    destinationId.value = destinations.value[0]?.id ?? null;
  } catch (error) {
    fail(error, 'Daftar rekening gagal dimuat');
  }
});

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!isComplete.value) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    await props.submit({
      direction: type.value,
      ...categoryPayload(category.value!, custom.value),
      amount: amount.value!,
      note: note.value.trim() || undefined,
      to_wallet_id: category.value === 'pindah_dana' ? destinationId.value! : undefined,
      client_ref: clientRef,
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
