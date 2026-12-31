<template>
  <Dialog
    v-model:visible="visible"
    modal
    class="w-full max-w-md"
    :header="category ? 'Ubah Kategori' : 'Tambah Kategori'"
    :closable="!submitting"
  >
    <div class="space-y-4">
      <SelectButton
        v-if="!category"
        v-model="direction"
        :options="DIRECTIONS"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :disabled="submitting"
        aria-label="Jenis kategori"
      />
      <UiFormGroup
        label="Nama"
        variant="vertical"
        :error="submitted && !name.trim() ? 'Nama kategori wajib diisi.' : undefined"
      >
        <InputText v-model="name" maxlength="60" fluid :disabled="submitting" placeholder="Contoh: Uang parkir" />
      </UiFormGroup>
      <UiFormGroup
        label="Kelompok"
        variant="vertical"
        :error="submitted && !group ? 'Pilih kelompoknya.' : undefined"
      >
        <Select
          v-model="group"
          :options="CATEGORY_GROUPS[direction]"
          option-label="label"
          option-value="value"
          fluid
          :disabled="submitting"
          placeholder="Pilih kelompok"
        />
        <small v-if="categoryHint(group)" class="text-xs text-gray-400">{{ categoryHint(group) }}</small>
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
import { ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { createEntryCategory, updateEntryCategory, type EntryCategory } from '@/modules/wallet/services/api.ts';
import { CATEGORY_GROUPS, categoryHint, groupOf } from '@/modules/wallet/services/categories.ts';

const DIRECTIONS = [
  { label: 'Pemasukan', value: 'in' },
  { label: 'Pengeluaran', value: 'out' },
];

const props = defineProps<{ category: EntryCategory | null }>();
const emit = defineEmits<{ (e: 'saved'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const direction = ref<'in' | 'out'>('out');
const name = ref('');
const group = ref<string | null>(null);
const submitting = ref(false);
const submitted = ref(false);

// Refusals explain what to do first, so they stay long enough to read.
const fail = (error: unknown, fallback = 'Terjadi kesalahan') =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback, life: 8000 });

watch(visible, (v) => {
  if (!v) return;
  direction.value = props.category?.direction ?? 'out';
  name.value = props.category?.name ?? '';
  group.value = props.category ? groupOf(props.category.base_category) : null;
  submitted.value = false;
});
// A group of the other direction would be rejected.
watch(direction, () => {
  if (!props.category) group.value = null;
});

const onSubmit = async () => {
  if (submitting.value) return;
  submitted.value = true;
  if (!name.value.trim() || !group.value) {
    showToast({ type: 'warn', title: 'Belum lengkap', message: 'Periksa kolom yang ditandai merah.' });
    return;
  }
  submitting.value = true;
  try {
    if (props.category) {
      await updateEntryCategory(props.category.id, {
        name: name.value.trim(),
        // Only a real change of group, so a finer built-in category is not overwritten.
        base_category: group.value === groupOf(props.category.base_category) ? undefined : group.value,
      });
    } else {
      await createEntryCategory({ name: name.value.trim(), direction: direction.value, base_category: group.value });
    }
    showToast({ type: 'success', title: 'Sukses', message: 'Kategori tersimpan' });
    visible.value = false;
    emit('saved');
  } catch (error) {
    fail(error);
  } finally {
    submitting.value = false;
  }
};
</script>
