<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="isEditing ? 'Ubah Meja' : 'Tambah Meja'"
    class="w-full max-w-md"
    :closable="!saving"
  >
    <form class="space-y-4 pt-1" @submit.prevent="save">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <UiFormGroup label="Kode meja" variant="vertical" :error="errors.code">
          <InputText
            v-model="form.code"
            placeholder="Contoh: M-01"
            autofocus
            fluid
            :disabled="saving"
          />
        </UiFormGroup>
        <UiFormGroup label="Kapasitas" variant="vertical">
          <InputNumber
            v-model="form.capacity"
            placeholder="Contoh: 4"
            :min="1"
            fluid
            :disabled="saving"
          />
        </UiFormGroup>
      </div>

      <UiFormGroup label="Nama meja" variant="vertical" :error="errors.name">
        <InputText
          v-model="form.name"
          placeholder="Contoh: Meja 1 / Teras Depan"
          fluid
          :disabled="saving"
        />
      </UiFormGroup>

      <UiSwitchCard
        v-model="form.is_active"
        title="Aktif"
        description="Meja nonaktif tidak tampil di kasir maupun menu QR."
      />

      <div class="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          severity="secondary"
          variant="outlined"
          label="Batal"
          size="small"
          :disabled="saving"
          @click="visible = false"
        />
        <Button
          type="submit"
          :label="isEditing ? 'Simpan Perubahan' : 'Simpan'"
          size="small"
          :loading="saving"
        />
      </div>
    </form>
  </Dialog>
</template>

<script setup lang="ts">
import { reactive, computed, ref, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { patchOutletTable, postOutletTable } from '@/modules/outlet/services/api.ts';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';
import UiSwitchCard from '@umkm-pos/ui/components/UiSwitchCard.vue';

const props = defineProps<{
  outletId: string;
  visible: boolean;
  table: any;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
  saved: [];
}>();

const visible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit('update:visible', val),
});

const isEditing = computed(() => !!props.table?.id);
const saving = ref(false);

const form = reactive({
  code: '',
  name: '',
  capacity: null as number | null,
  is_active: true,
});

const errors = reactive({
  code: '',
  name: '',
});

const resetForm = () => {
  form.code = '';
  form.name = '';
  form.capacity = null;
  form.is_active = true;
  errors.code = '';
  errors.name = '';
};

watch(() => props.visible, (val) => {
  if (!val) return;
  errors.code = '';
  errors.name = '';
  if (props.table) {
    form.code = props.table.code || '';
    form.name = props.table.name || '';
    form.capacity = props.table.capacity;
    form.is_active = props.table.is_active ?? true;
  } else {
    resetForm();
  }
});

const save = async () => {
  errors.code = form.code.trim() ? '' : 'Kode meja wajib diisi.';
  errors.name = form.name.trim() ? '' : 'Nama meja wajib diisi.';
  if (errors.code || errors.name || saving.value) return;

  try {
    saving.value = true;
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      capacity: form.capacity,
      is_active: form.is_active,
    };

    if (isEditing.value) {
      await patchOutletTable(props.outletId, props.table.id, payload);
    } else {
      await postOutletTable(props.outletId, payload);
    }

    showToast({
      type: 'success',
      title: isEditing.value ? 'Meja diperbarui' : 'Meja ditambahkan',
      message: `${payload.name} berhasil disimpan.`,
    });
    visible.value = false;
    emit('saved');
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal menyimpan meja',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    saving.value = false;
  }
};
</script>
