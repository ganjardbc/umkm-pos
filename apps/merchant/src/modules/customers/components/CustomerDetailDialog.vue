<template>
  <Dialog
    v-model:visible="visibility"
    modal
    header="Detail Pelanggan"
    class="w-full max-w-lg"
  >
    <UiLoading
      v-if="loading"
      message="Memuat riwayat..."
    />

    <div
      v-else-if="detail"
      class="space-y-4 pt-1"
    >
      <!-- Customer Hero -->
      <div class="flex items-start gap-3">
        <Avatar
          :label="detail.name?.charAt(0)?.toUpperCase() || '?'"
          shape="circle"
          class="shrink-0 w-12! h-12! text-lg! font-bold! bg-primary-50! text-primary! dark:bg-primary-900! dark:text-primary-200!"
        />
        <div class="min-w-0 flex-1 space-y-0.5">
          <h2 class="text-base font-extrabold text-gray-900 dark:text-gray-50 truncate">
            {{ detail.name }}
          </h2>
          <div v-if="detail.phone" class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <i class="pi pi-whatsapp text-emerald-500 text-xs!" />
            <span>{{ detail.phone }}</span>
          </div>
          <p v-if="detail.note" class="text-xs text-gray-500 dark:text-gray-400 pt-0.5">
            {{ detail.note }}
          </p>
        </div>
      </div>

      <!-- KPI Stats -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dark p-3">
          <div class="text-[11px] text-gray-500 dark:text-gray-400">Transaksi</div>
          <div class="text-base font-extrabold text-gray-900 dark:text-gray-50">
            {{ detail.stats.transaction_count }}
          </div>
        </div>
        <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dark p-3">
          <div class="text-[11px] text-gray-500 dark:text-gray-400">Total Belanja</div>
          <div class="text-base font-extrabold text-primary dark:text-primary-400 truncate">
            {{ getCurrency(detail.stats.total_spent) }}
          </div>
        </div>
        <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dark p-3">
          <div class="text-[11px] text-gray-500 dark:text-gray-400">Terakhir Datang</div>
          <div class="text-xs font-bold text-gray-900 dark:text-gray-50 mt-0.5">
            {{ detail.stats.last_visit ? formatDateTime(detail.stats.last_visit) : '-' }}
          </div>
        </div>
      </div>

      <!-- Recent Transactions -->
      <div class="space-y-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Transaksi Terakhir
        </h3>
        <p
          v-if="detail.recent_transactions.length === 0"
          class="py-4 text-center text-sm text-gray-400"
        >
          Belum ada transaksi.
        </p>
        <div
          v-else
          class="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-200 dark:border-gray-800 px-3"
        >
          <button
            v-for="trx in detail.recent_transactions"
            :key="trx.id"
            type="button"
            class="w-full flex items-center justify-between gap-3 py-2.5 text-left cursor-pointer transition-opacity hover:opacity-80"
            @click="openTransaction(trx.id)"
          >
            <div class="min-w-0">
              <div class="text-sm font-medium text-gray-900 dark:text-gray-50 truncate">
                {{ formatDateTime(trx.created_at) }}
              </div>
              <div class="text-xs text-gray-400 truncate">
                {{ trx.outlets?.name || '-' }}
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <div class="text-right">
                <div
                  class="text-sm"
                  :class="trx.is_cancelled ? 'line-through text-gray-400' : 'font-bold text-gray-900 dark:text-gray-50'"
                >
                  {{ getCurrency(trx.total_amount) }}
                </div>
                <div v-if="trx.is_cancelled" class="text-[11px] font-medium text-red-500">
                  Dibatalkan
                </div>
              </div>
              <i class="pi pi-chevron-right text-[10px]! text-gray-400" />
            </div>
          </button>
        </div>
      </div>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getCurrency, getErrorMessage, formatDateTime } from '@umkm-pos/ui/helpers/utils';
import { showToast } from '@umkm-pos/ui/helpers/toast';
import UiLoading from '@umkm-pos/ui/components/UiLoading.vue';
import { getDetailCustomer } from '@/modules/customers/services/api.ts';

const props = defineProps<{ customerId: string | null }>();
const visibility = defineModel<boolean>('visibility', { required: true });

const router = useRouter();
const detail = ref<any>(null);
const loading = ref(false);

const openTransaction = (id: string) => {
  visibility.value = false;
  router.push(`/transaction/detail/${id}`);
};

watch(visibility, async (open) => {
  if (!open || !props.customerId) return;
  detail.value = null;
  try {
    loading.value = true;
    detail.value = (await getDetailCustomer(props.customerId))?.data?.data;
  } catch (error) {
    showToast({ type: 'error', title: 'Gagal', message: getErrorMessage(error) || 'Gagal memuat pelanggan.' });
    visibility.value = false;
  } finally {
    loading.value = false;
  }
});
</script>
