<template>
  <Dialog
    v-model:visible="visibility"
    modal
    header="Tetapkan Outlet dan Role"
    class="w-[92vw] max-w-md"
  >
    <div class="space-y-4">
      <UiFormGroup label="Outlet" variant="vertical">
        <Select
          v-model="selectedOutletId"
          :options="outlets"
          option-label="name"
          option-value="id"
          placeholder="Pilih outlet"
          :loading="loadingOutlets"
          filter
          fluid
        />
      </UiFormGroup>

      <UiFormGroup label="Role" variant="vertical">
        <Select
          v-model="selectedRoleId"
          :options="selectableRoles"
          option-label="name"
          option-value="id"
          placeholder="Pilih role"
          :loading="loadingRoles"
          fluid
        >
          <template #option="{ option }">
            <div class="flex flex-col">
              <span class="text-sm font-semibold capitalize">{{ option.name }}</span>
              <span v-if="option.description" class="text-xs text-gray-400">{{ option.description }}</span>
            </div>
          </template>
        </Select>
      </UiFormGroup>
    </div>

    <template #footer>
      <div class="w-full flex justify-end gap-2 pt-2">
        <Button
          type="button"
          severity="secondary"
          variant="outlined"
          label="Batal"
          class="flex-1"
          @click="emits('cancel')"
        />
        <Button
          type="button"
          label="Simpan"
          class="flex-1"
          :disabled="!outletSelected || !roleSelected"
          @click="onSave"
        />
      </div>
    </template>
  </Dialog>
</template>

<script lang="ts" setup>
import { ref, onMounted, computed, watch } from 'vue';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import { getListOutlet } from '@/modules/outlet/services/api.ts';
import { getListRole } from '@/modules/user/services/api.ts';
import UiFormGroup from '@umkm-pos/ui/components/UiFormGroup.vue';

const emits = defineEmits(['submit', 'cancel']);

const visibility = defineModel<boolean>('visibility', {
  required: true,
});

const outlets = ref<any[]>([]);
const loadingOutlets = ref(false);
const selectedOutletId = ref<string | null>(null);

const roles = ref<any[]>([]);
const loadingRoles = ref(false);
const selectedRoleId = ref<string | null>(null);

const selectableRoles = computed(() => roles.value.filter((role) => role.name !== 'admin'));
const outletSelected = computed(() => outlets.value.find((o) => o.id === selectedOutletId.value) || null);
const roleSelected = computed(() => selectableRoles.value.find((r) => r.id === selectedRoleId.value) || null);

const fetchOutlet = async () => {
  try {
    loadingOutlets.value = true;
    const response = await getListOutlet({ page: 1, limit: 100 });
    outlets.value = response?.data?.data?.data || [];
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingOutlets.value = false;
  }
};

const fetchRole = async () => {
  try {
    loadingRoles.value = true;
    const response = await getListRole({ page: 1, limit: 100 });
    roles.value = response?.data?.data?.data || [];
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    loadingRoles.value = false;
  }
};

const onSave = () => {
  if (!outletSelected.value || !roleSelected.value) return;
  emits('submit', {
    outlet: outletSelected.value,
    role: roleSelected.value,
  });
};

watch(
  () => visibility.value,
  (val) => {
    if (val) {
      selectedOutletId.value = null;
      selectedRoleId.value = null;
    }
  },
);

onMounted(() => {
  fetchRole();
  fetchOutlet();
});
</script>
