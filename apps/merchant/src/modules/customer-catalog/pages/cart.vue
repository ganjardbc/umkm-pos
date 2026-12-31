<template>
  <div class="w-full space-y-3.5">
    <!-- Empty cart -->
    <UiCard v-if="catalogStore.cartItems.length === 0" class="rounded-2xl! border! border-gray-100! dark:border-white/5!">
      <div class="flex flex-col items-center justify-center py-10 text-center space-y-2">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-dark dark:text-gray-500">
          <i class="pi pi-shopping-cart text-xl!" />
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-gray-50">
          Keranjang masih kosong
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400 max-w-[240px]">
          Yuk pilih menu favoritmu dulu sebelum membuat pesanan.
        </p>
        <Button
          class="mt-2! rounded-xl!"
          label="Pilih Menu"
          icon="pi pi-plus"
          size="small"
          @click="goToBrowse"
        />
      </div>
    </UiCard>

    <template v-else>
      <!-- Cart header bar -->
      <div class="flex items-center justify-between gap-2 px-0.5">
        <div class="flex items-center gap-2 min-w-0">
          <h2 class="text-sm font-extrabold text-gray-900 dark:text-gray-50 truncate">
            Menu Dipilih
          </h2>
          <Tag
            :value="`${catalogStore.cartItemCount} item`"
            severity="secondary"
            rounded
            class="text-[11px]! shrink-0"
          />
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <Button
            label="Tambah"
            icon="pi pi-plus"
            severity="secondary"
            variant="outlined"
            size="small"
            class="rounded-xl! text-xs!"
            @click="goToBrowse"
          />
          <Button
            icon="pi pi-trash"
            severity="danger"
            variant="text"
            rounded
            size="small"
            aria-label="Kosongkan keranjang"
            title="Kosongkan keranjang"
            @click="onClearCart"
          />
        </div>
      </div>

      <!-- Cart item card list (matching cashier sticky cart pattern) -->
      <div class="space-y-3">
        <UiCard
          v-for="item in catalogStore.cartItems"
          :key="item.key ?? item.id"
          class="p-3.5! gap-2.5! rounded-2xl! border! border-gray-200/80! dark:border-white/10!"
        >
          <!-- Top: Thumbnail + Product Info + Remove (when qty > 1) -->
          <div class="flex items-start gap-3">
            <UiLazyImage
              :src="item.thumbnail"
              :alt="item.name"
              class="w-12 h-12 rounded-lg shrink-0 bg-slate-100 dark:bg-dark"
              icon-class="text-base text-gray-300 dark:text-gray-600"
            />

            <div class="flex-1 min-w-0 space-y-0.5">
              <div class="flex items-start justify-between gap-2">
                <div class="text-sm font-bold text-gray-900 dark:text-gray-50 leading-snug line-clamp-2">
                  {{ item.name }}
                </div>
                <Button
                  v-if="item.quantity > 1"
                  icon="pi pi-times"
                  severity="secondary"
                  variant="text"
                  rounded
                  size="small"
                  class="-mr-1.5! -mt-1! w-6! h-6! shrink-0"
                  aria-label="Hapus item"
                  @click="catalogStore.removeFromCart(item.key ?? item.id)"
                />
              </div>

              <div v-if="item.options?.length" class="flex flex-wrap gap-1 pt-0.5">
                <Tag
                  v-for="option in item.options"
                  :key="option.option_id"
                  severity="secondary"
                  class="px-1.5! py-0.5! text-[10px]! font-medium!"
                  :value="option.price_delta > 0 ? `${option.name} (+${getCurrency(option.price_delta)})` : option.name"
                />
              </div>
            </div>
          </div>

          <!-- Middle: Line Subtotal + PrimeVue Qty Stepper -->
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-sm font-extrabold text-primary dark:text-primary-400 tabular-nums">
                {{ getCurrency(Number(item.price) * item.quantity) }}
              </div>
              <div v-if="item.quantity > 1" class="text-[11px] text-gray-400 tabular-nums">
                {{ getCurrency(item.price) }} / item
              </div>
              <div
                v-if="catalogStore.productQtyInCart(item.id) >= item.stock_qty"
                class="text-[11px] font-semibold text-amber-600 dark:text-amber-400"
              >
                Stok maksimal
              </div>
            </div>

            <div class="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 p-0.5 shrink-0 dark:border-gray-700 dark:bg-dark">
              <Button
                :icon="item.quantity === 1 ? 'pi pi-trash' : 'pi pi-minus'"
                :severity="item.quantity === 1 ? 'danger' : 'secondary'"
                variant="text"
                rounded
                size="small"
                class="w-7! h-7! p-0!"
                :aria-label="item.quantity === 1 ? `Hapus ${item.name}` : `Kurangi ${item.name}`"
                @click="catalogStore.decrementQuantity(item.key ?? item.id)"
              />
              <span class="min-w-7 text-center text-xs font-bold text-gray-900 dark:text-gray-50 select-none tabular-nums">
                {{ item.quantity }}
              </span>
              <Button
                icon="pi pi-plus"
                variant="text"
                rounded
                size="small"
                class="w-7! h-7! p-0!"
                :aria-label="`Tambah ${item.name}`"
                :disabled="catalogStore.productQtyInCart(item.id) >= item.stock_qty"
                @click="catalogStore.incrementQuantity(item.key ?? item.id)"
              />
            </div>
          </div>

          <!-- Bottom: Item Note trigger (opens modal textarea) -->
          <Divider class="m-0!" />

          <Button
            variant="text"
            severity="secondary"
            size="small"
            fluid
            class="justify-between! px-0! py-0.5! text-xs! font-normal!"
            @click="openNoteModal(item)"
          >
            <span v-if="item.customer_note?.trim()" class="truncate italic text-gray-700 dark:text-gray-300 text-left">
              Catatan: {{ item.customer_note }}
            </span>
            <span v-else class="flex items-center gap-1.5 text-gray-400">
              <i class="pi pi-plus text-[10px]!" />
              Tambah catatan
            </span>
            <i class="pi pi-pencil text-[10px]! shrink-0 text-gray-400" />
          </Button>
        </UiCard>
      </div>

      <!-- Table selection card -->
      <UiCard class="p-4! gap-3! rounded-2xl! border! border-gray-100! dark:border-white/5!">
        <div class="flex items-center gap-2.5">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary dark:bg-primary-900 dark:text-primary-200">
            <i class="pi pi-map-marker text-sm!" />
          </div>
          <div class="min-w-0">
            <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">
              Nomor Meja
            </h2>
            <p class="text-[11px] text-gray-500 dark:text-gray-400">
              Wajib dipilih agar pesanan diantar ke meja yang tepat.
            </p>
          </div>
        </div>

        <Select
          v-model="selectedTableId"
          :options="tables"
          optionLabel="label"
          optionValue="id"
          placeholder="Pilih meja tempat duduk"
          fluid
          :invalid="tableError"
          @change="tableError = false"
        />
        <Message v-if="tableError" severity="error" variant="simple" size="small">
          Pilih meja terlebih dahulu sebelum membuat pesanan.
        </Message>
      </UiCard>

      <!-- Payment summary card -->
      <UiCard class="p-4! gap-3! rounded-2xl! border! border-gray-100! dark:border-white/5!">
        <h2 class="text-sm font-bold text-gray-900 dark:text-gray-50">
          Ringkasan Pesanan
        </h2>

        <div class="space-y-2 text-sm">
          <div class="flex items-center justify-between text-gray-500 dark:text-gray-400">
            <span>Jumlah Item</span>
            <span class="font-semibold text-gray-900 dark:text-gray-100 tabular-nums">
              {{ catalogStore.cartItemCount }} item
            </span>
          </div>
          <Divider type="dashed" class="my-0!" />
          <div class="flex items-center justify-between">
            <span class="font-bold text-gray-900 dark:text-gray-50">Total Estimasi</span>
            <span class="text-base font-extrabold text-primary dark:text-primary-400 tabular-nums">
              {{ getCurrency(catalogStore.cartTotal) }}
            </span>
          </div>
        </div>

        <Message severity="secondary" icon="pi pi-info-circle" :closable="false" class="text-[11px]!">
          Pembayaran dilakukan langsung di kasir setelah pesanan dikonfirmasi.
        </Message>
      </UiCard>

      <!-- Item Note Modal -->
      <Dialog
        v-model:visible="showNoteDialog"
        modal
        header="Catatan Item"
        :style="{ width: 'min(400px, calc(100vw - 2rem))' }"
      >
        <div class="space-y-2.5">
          <p v-if="editingNoteItem" class="text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
            {{ editingNoteItem.name }}
          </p>
          <Textarea
            v-model="noteDraft"
            rows="4"
            auto-resize
            fluid
            autofocus
            placeholder="Contoh: sedikit es, tidak pedas, pisah saus..."
            class="text-sm!"
          />
        </div>

        <template #footer>
          <div class="grid w-full grid-cols-2 gap-2.5">
            <Button
              label="Batal"
              severity="secondary"
              variant="outlined"
              fluid
              @click="showNoteDialog = false"
            />
            <Button
              label="Simpan"
              fluid
              @click="saveNote"
            />
          </div>
        </template>
      </Dialog>

      <!-- Sticky mobile checkout footer -->
      <div class="fixed inset-x-0 bottom-0 z-20">
        <div
          class="mx-auto flex max-w-[440px] items-center gap-3 border-t border-gray-200/80 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-white/10 dark:bg-[#18181b]/95"
        >
          <div class="min-w-0 flex-1">
            <p class="text-[11px] font-medium text-gray-500 dark:text-gray-400">
              Total ({{ catalogStore.cartItemCount }} item)
            </p>
            <p class="truncate text-base font-extrabold text-gray-900 dark:text-gray-50 tabular-nums">
              {{ getCurrency(catalogStore.cartTotal) }}
            </p>
          </div>
          <Button
            label="Buat Pesanan"
            icon="pi pi-check"
            class="shrink-0 rounded-xl! px-5! py-2.5! font-bold!"
            :loading="isSubmitting"
            :disabled="!catalogStore.isCashierOpen"
            @click="confirmSubmitOrder"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import UiCard from '@umkm-pos/ui/components/UiCard.vue';
import UiLazyImage from '@umkm-pos/ui/components/UiLazyImage.vue';
import { getCurrency, getErrorMessage } from '@umkm-pos/ui/helpers/utils';
import { showConfirm, showToast } from '@umkm-pos/ui/helpers/toast';
import { useCatalogStore } from '../stores/index.ts';
import { getCatalogTables } from '../services/api.ts';

const route = useRoute();
const router = useRouter();
const outletId = route.params.outletId as string;
const catalogStore = useCatalogStore();

const tables = ref<any[]>([]);
const selectedTableId = ref('');
const tableError = ref(false);
const isSubmitting = ref(false);

const showNoteDialog = ref(false);
const editingNoteItem = ref<any>(null);
const noteDraft = ref('');

const openNoteModal = (item: any) => {
  editingNoteItem.value = item;
  noteDraft.value = item.customer_note || '';
  showNoteDialog.value = true;
};

const saveNote = () => {
  if (editingNoteItem.value) {
    editingNoteItem.value.customer_note = noteDraft.value.trim();
  }
  showNoteDialog.value = false;
};

const goToBrowse = () => {
  router.push({ name: 'customer-catalog-browse', params: { outletId } });
};

const onClearCart = () => {
  showConfirm({
    header: 'Kosongkan Keranjang',
    message: 'Yakin ingin mengosongkan keranjang?',
    rejectLabel: 'Batal',
    acceptLabel: 'Kosongkan',
    type: 'warn',
    accept: () => {
      catalogStore.clearCart();
      editingNoteItem.value = null;
      noteDraft.value = '';
      showToast({
        type: 'success',
        title: 'Keranjang dikosongkan',
        message: 'Semua item telah dihapus dari keranjang.',
      });
    },
  });
};

const confirmSubmitOrder = () => {
  if (isSubmitting.value) return;

  if (!catalogStore.isCashierOpen) {
    showToast({
      type: 'warn',
      title: 'Kasir belum dibuka',
      message: 'Outlet belum menerima pesanan saat ini.',
    });
    return;
  }

  if (!selectedTableId.value) {
    tableError.value = true;
    showToast({ type: 'warn', title: 'Pilih meja dulu.', message: 'Meja wajib dipilih.' });
    return;
  }

  showConfirm({
    header: 'Buat Pesanan',
    message: 'Pastikan menu dan meja sudah benar. Lanjut membuat pesanan?',
    rejectLabel: 'Cek Lagi',
    acceptLabel: 'Buat Pesanan',
    type: 'info',
    accept: submitOrder,
  });
};

const submitOrder = async () => {
  try {
    isSubmitting.value = true;
    await catalogStore.refreshCashierStatus(outletId);
    if (!catalogStore.isCashierOpen) {
      showToast({
        type: 'warn',
        title: 'Kasir belum dibuka',
        message: 'Outlet belum menerima pesanan saat ini.',
      });
      return;
    }

    await catalogStore.submitOrder({
      outlet_id: outletId,
      table_id: selectedTableId.value,
      payment_method: 'pending',
      items: catalogStore.cartItems.map((item) => ({
        product_id: item.id,
        qty: item.quantity,
        customer_note: item.customer_note,
        option_ids: item.options?.length ? item.options.map((o) => o.option_id) : undefined,
      })),
    });
    editingNoteItem.value = null;
    noteDraft.value = '';
    showToast({
      type: 'success',
      title: 'Pesanan dibuat.',
      message: 'Tunggu konfirmasi dari kasir ya.',
    });
    router.push({ name: 'customer-catalog-home', params: { outletId } });
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal membuat pesanan.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(async () => {
  try {
    const response = await getCatalogTables(outletId);
    tables.value = (response?.data?.data || []).map((table: any) => ({
      ...table,
      label: table.code ? `${table.name} (${table.code})` : table.name,
    }));
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Gagal memuat meja.',
      message: getErrorMessage(error) || 'Terjadi kesalahan.',
    });
  }
});
</script>
