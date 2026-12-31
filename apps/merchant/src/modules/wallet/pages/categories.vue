<template>
  <div class="w-full space-y-4">
    <div class="flex items-center gap-3 min-w-0">
      <Button
        severity="secondary"
        icon="pi pi-arrow-left"
        size="small"
        aria-label="Kembali"
        @click="router.push({ name: PREFIX_ROUTE_NAME })"
      />
      <h1 class="flex-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50 truncate">Kategori</h1>
      <Button label="Tambah" icon="pi pi-plus" size="small" @click="openForm(null)" />
    </div>

    <UiLoading v-if="loading" message="Memuat kategori..." />

    <UiCard v-else>
      <p v-if="!categories.length" class="text-sm text-gray-500 dark:text-gray-400">
        Belum ada kategori sendiri. Contoh: "Uang parkir" di kelompok Biaya usaha.
      </p>
      <ul v-else class="divide-y divide-gray-100 dark:divide-gray-700">
        <li v-for="item in categories" :key="item.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-sm font-bold text-gray-900 dark:text-gray-50 truncate">{{ item.name }}</span>
              <Tag v-if="!item.is_active" value="Nonaktif" severity="secondary" />
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400 truncate">
              {{ item.direction === 'in' ? 'Pemasukan' : 'Pengeluaran' }} · {{ groupLabel(item) }}
            </div>
          </div>
          <Button
            icon="pi pi-pencil"
            severity="secondary"
            variant="text"
            size="small"
            :aria-label="`Ubah ${item.name}`"
            @click="openForm(item)"
          />
          <Button
            :icon="item.is_active ? 'pi pi-ban' : 'pi pi-check-circle'"
            :severity="item.is_active ? 'danger' : 'success'"
            variant="text"
            size="small"
            :aria-label="`${item.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${item.name}`"
            @click="toggle(item)"
          />
        </li>
      </ul>
    </UiCard>

    <CategoryFormDialog v-model:visible="showForm" :category="editing" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { getEntryCategories, updateEntryCategory, type EntryCategory } from '@/modules/wallet/services/api.ts';
import { CATEGORY_GROUPS, groupOf } from '@/modules/wallet/services/categories.ts';
import { PREFIX_ROUTE_NAME } from '@/modules/wallet/services/constants.ts';
import CategoryFormDialog from '@/modules/wallet/components/CategoryFormDialog.vue';

const router = useRouter();
const loading = ref(true);
const categories = ref<EntryCategory[]>([]);
const showForm = ref(false);
const editing = ref<EntryCategory | null>(null);

const openForm = (category: EntryCategory | null) => {
  editing.value = category;
  showForm.value = true;
};

const groupLabel = (item: EntryCategory) =>
  CATEGORY_GROUPS[item.direction].find((g) => g.value === groupOf(item.base_category))?.label;

const fail = (error: unknown, fallback: string) =>
  showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || fallback });

const load = async () => {
  try {
    categories.value = await getEntryCategories();
  } catch (error) {
    fail(error, 'Kategori gagal dimuat');
  } finally {
    loading.value = false;
  }
};

// Reversible, so no confirmation.
const toggle = async (item: EntryCategory) => {
  try {
    await updateEntryCategory(item.id, { is_active: !item.is_active });
    showToast({
      type: 'success',
      title: 'Sukses',
      message: item.is_active ? 'Kategori dinonaktifkan' : 'Kategori diaktifkan',
    });
    await load();
  } catch (error) {
    fail(error, 'Kategori gagal diubah');
  }
};

onMounted(load);
</script>
