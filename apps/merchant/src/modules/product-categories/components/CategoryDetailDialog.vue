<template>
  <Dialog
    v-model:visible="visibility"
    modal
    header="Detail Kategori"
    class="w-full max-w-md"
  >
    <div v-if="category" class="space-y-4 pt-1">
      <!-- Hero -->
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">
              {{ category.name || '-' }}
            </h2>
            <Tag
              :value="category.is_active ? 'Aktif' : 'Tidak Aktif'"
              :severity="category.is_active ? 'success' : 'danger'"
              class="text-[11px]!"
            />
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Kategori Produk
          </p>
        </div>

        <div class="w-12 h-12 shrink-0 rounded-2xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200 flex items-center justify-center">
          <i class="pi pi-tag text-lg!" />
        </div>
      </div>

      <!-- Info Rows -->
      <div class="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-200 dark:border-gray-800 px-3">
        <div class="flex items-start gap-3 py-3">
          <div class="w-8 h-8 shrink-0 rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 flex items-center justify-center mt-0.5">
            <i class="pi pi-align-left text-xs!" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs text-gray-500 dark:text-gray-400">Deskripsi</div>
            <div class="text-sm font-medium text-gray-900 dark:text-gray-50 whitespace-pre-line break-words">
              {{ category.description || 'Tanpa deskripsi' }}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 py-3">
          <div class="w-8 h-8 shrink-0 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
            <i class="pi pi-clock text-xs!" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs text-gray-500 dark:text-gray-400">Terakhir Diperbarui</div>
            <div class="text-sm font-medium text-gray-900 dark:text-gray-50">
              {{ formatDateTime(category.updated_at || category.created_at) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div
        class="grid gap-2.5 w-full"
        :class="canUpdate && category ? 'grid-cols-2' : 'grid-cols-1'"
      >
        <Button
          type="button"
          severity="secondary"
          variant="outlined"
          label="Tutup"
          fluid
          @click="visibility = false"
        />
        <Button
          v-if="canUpdate && category"
          type="button"
          icon="pi pi-pencil"
          label="Ubah"
          fluid
          @click="onEdit"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { formatDateTime } from '@umkm-pos/ui/helpers/utils';

const visibility = defineModel<boolean>('visibility', { required: true });

const props = defineProps<{
  category?: any | null;
  canUpdate?: boolean;
}>();

const emit = defineEmits<{
  edit: [category: any];
}>();

const onEdit = () => {
  const target = props.category;
  visibility.value = false;
  if (target) emit('edit', target);
};
</script>
