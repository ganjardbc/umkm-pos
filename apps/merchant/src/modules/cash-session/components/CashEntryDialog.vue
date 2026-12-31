<template>
  <Dialog
    v-model:visible="visible"
    modal
    class="w-full max-w-md"
    header="Catat Kas"
    :closable="!submitting"
  >
    <div class="space-y-3">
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
      <UiFormGroup label="Nominal" variant="vertical">
        <InputNumber
          v-model="amount"
          mode="currency"
          currency="IDR"
          locale="id-ID"
          :min="0"
          fluid
          :disabled="submitting"
          placeholder="Masukkan nominal"
        />
      </UiFormGroup>
      <UiFormGroup label="Kategori" variant="vertical">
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
      <UiFormGroup v-if="category === 'pindah_dana'" label="Rekening Tujuan" variant="vertical">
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
      <UiFormGroup label="Catatan" variant="vertical">
        <Textarea
          v-model="note"
          rows="3"
          maxlength="255"
          fluid
          :disabled="submitting"
          placeholder="Catatan (opsional)"
        />
      </UiFormGroup>
      <Message v-if="errorMessage" severity="error" size="small">
        {{ errorMessage }}
      </Message>
    </div>

    <template #footer>
      <div class="grid grid-cols-2 gap-2.5 w-full">
        <Button
          label="Batal"
          severity="secondary"
          variant="outlined"
          fluid
          :disabled="submitting"
          @click="visible = false"
        />
        <Button
          label="Simpan"
          fluid
          :loading="submitting"
          :disabled="submitting || !isComplete"
          @click="onSubmit"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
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
const errorMessage = ref('');
let clientRef = '';

// Reset only when opening, so a failed submit keeps the inputs.
watch(visible, async (v) => {
  if (v) {
    type.value = props.initialType ?? 'in';
    amount.value = null;
    category.value = null;
    note.value = '';
    destinationId.value = null;
    errorMessage.value = '';
    try {
      custom.value = await getEntryCategories();
    } catch (error) {
      errorMessage.value = getErrorMessage(error) || 'Kategori sendiri gagal dimuat';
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
    errorMessage.value = getErrorMessage(error) || 'Daftar rekening gagal dimuat';
  }
});

const onSubmit = async () => {
  if (!isComplete.value || submitting.value) return;
  submitting.value = true;
  errorMessage.value = '';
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
    errorMessage.value = getErrorMessage(error) || 'Terjadi kesalahan';
  } finally {
    submitting.value = false;
  }
};
</script>
